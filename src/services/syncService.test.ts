import test from "node:test";
import assert from "node:assert/strict";
import { mergeById, hasMeaningfulLocalData, decideSyncPlan } from "./syncMerge.ts";

type Item = { id: string; updatedAt: string; name: string };

test("hasMeaningfulLocalData detects empty vs non-empty", () => {
  assert.equal(hasMeaningfulLocalData([], [], []), false);
  assert.equal(hasMeaningfulLocalData([{ id: "t1" } as any], [], []), true);
  assert.equal(hasMeaningfulLocalData([], [{ id: "p1" } as any], []), true);
  assert.equal(hasMeaningfulLocalData([], [], [{ id: "g1" } as any]), true);
});

test("mergeById keeps newer local item when timestamps differ", () => {
  const local: Item[] = [{ id: "1", updatedAt: "2026-01-02T00:00:00.000Z", name: "local" }];
  const remote: Item[] = [{ id: "1", updatedAt: "2026-01-01T00:00:00.000Z", name: "remote" }];
  const merged = mergeById(local, remote, new Set());
  assert.equal(merged.length, 1);
  assert.equal(merged[0].name, "local");
});

test("mergeById keeps newer remote item when timestamps differ", () => {
  const local: Item[] = [{ id: "1", updatedAt: "2026-01-01T00:00:00.000Z", name: "local" }];
  const remote: Item[] = [{ id: "1", updatedAt: "2026-01-03T00:00:00.000Z", name: "remote" }];
  const merged = mergeById(local, remote, new Set());
  assert.equal(merged[0].name, "remote");
});

test("mergeById unions distinct records", () => {
  const local: Item[] = [{ id: "l", updatedAt: "2026-01-01T00:00:00.000Z", name: "local" }];
  const remote: Item[] = [{ id: "r", updatedAt: "2026-01-01T00:00:00.000Z", name: "remote" }];
  const merged = mergeById(local, remote, new Set());
  assert.deepEqual(merged.map((x) => x.id).sort(), ["l", "r"]);
});

test("mergeById respects tombstones (deleted ids)", () => {
  const local: Item[] = [{ id: "1", updatedAt: "2026-01-02T00:00:00.000Z", name: "local" }];
  const remote: Item[] = [{ id: "1", updatedAt: "2026-01-01T00:00:00.000Z", name: "remote" }];
  const merged = mergeById(local, remote, new Set(["1"]));
  assert.equal(merged.length, 0);
});

test("mergeById does not resurrect deleted remote-only record", () => {
  const local: Item[] = [];
  const remote: Item[] = [{ id: "gone", updatedAt: "2026-01-01T00:00:00.000Z", name: "remote" }];
  const merged = mergeById(local, remote, new Set(["gone"]));
  assert.deepEqual(merged, []);
});

test("mergeById keeps local-only record when not deleted", () => {
  const local: Item[] = [{ id: "new-local", updatedAt: "2026-01-01T00:00:00.000Z", name: "draft" }];
  const remote: Item[] = [];
  const merged = mergeById(local, remote, new Set());
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, "new-local");
});

test("sync merge keeps local draft when cloud is empty and item not tombstoned", () => {
  const local = [{ id: "x", updatedAt: "2026-01-01T00:00:00.000Z", name: "draft" }];
  const remote: typeof local = [];
  const merged = mergeById(local, remote, new Set());
  assert.equal(merged[0]?.name, "draft");
});

// Focused critical sync decision tests (pure, no Firestore emulator available in this env)
test("initial sync: empty cloud + local data requires explicit keep-local decision", () => {
  const plan = decideSyncPlan({ sameAccount: true, hasPreviousSync: false, localHasData: true, cloudHasData: false });
  assert.deepEqual(plan, { status: "needs-decision", reason: "local-has-data" });
});

test("initial sync: empty local + cloud data requires explicit keep-cloud decision", () => {
  const plan = decideSyncPlan({ sameAccount: true, hasPreviousSync: false, localHasData: false, cloudHasData: true });
  assert.deepEqual(plan, { status: "needs-decision", reason: "cloud-has-data" });
});

test("initial sync: both local and cloud data require explicit merge/choice", () => {
  const plan = decideSyncPlan({ sameAccount: true, hasPreviousSync: false, localHasData: true, cloudHasData: true });
  assert.deepEqual(plan, { status: "needs-decision", reason: "local-and-cloud" });
});

test("account switch with local data requires decision (account isolation)", () => {
  const plan = decideSyncPlan({ sameAccount: false, hasPreviousSync: true, localHasData: true, cloudHasData: true });
  assert.deepEqual(plan, { status: "needs-decision", reason: "account-switch" });
});

test("same account after previous sync can auto-sync (no silent overwrite path)", () => {
  const plan = decideSyncPlan({ sameAccount: true, hasPreviousSync: true, localHasData: true, cloudHasData: true });
  assert.deepEqual(plan, { status: "ready" });
});

test("empty local and empty cloud is ready (no-op sync)", () => {
  const plan = decideSyncPlan({ sameAccount: true, hasPreviousSync: false, localHasData: false, cloudHasData: false });
  assert.deepEqual(plan, { status: "ready" });
});
