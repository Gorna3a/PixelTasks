import type { Project, Tag, Task } from "../types";

export function hasMeaningfulLocalData(tasks: Task[], projects: Project[], tags: Tag[]): boolean {
  return tasks.length > 0 || projects.length > 0 || tags.length > 0;
}

export function parseIsoMs(value: string | null | undefined): number {
  if (!value) return 0;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
}

export function mergeById<T extends { id: string; updatedAt: string }>(
  local: T[],
  remote: T[],
  deletedIds: Set<string>,
): T[] {
  const map = new Map<string, T>();
  for (const item of remote) {
    if (!item || typeof item.id !== "string") continue;
    if (!deletedIds.has(item.id)) map.set(item.id, item);
  }
  for (const item of local) {
    if (!item || typeof item.id !== "string") continue;
    if (deletedIds.has(item.id)) continue;
    const existing = map.get(item.id);
    if (!existing || parseIsoMs(item.updatedAt) >= parseIsoMs(existing.updatedAt)) {
      map.set(item.id, item);
    }
  }
  return [...map.values()];
}

export function uniq(ids: string[]): string[] {
  return [...new Set(ids.filter((id) => typeof id === "string" && id.length > 0))];
}


export type SyncDecisionReason = "local-and-cloud" | "account-switch" | "cloud-has-data" | "local-has-data";

export function decideSyncPlan(input: {
  sameAccount: boolean;
  hasPreviousSync: boolean;
  localHasData: boolean;
  cloudHasData: boolean;
}): { status: "ready" | "needs-decision"; reason?: SyncDecisionReason } {
  if (!input.sameAccount && input.localHasData) {
    return { status: "needs-decision", reason: "account-switch" };
  }
  if (!input.sameAccount || !input.hasPreviousSync) {
    if (input.localHasData && input.cloudHasData) return { status: "needs-decision", reason: "local-and-cloud" };
    if (input.localHasData && !input.cloudHasData) return { status: "needs-decision", reason: "local-has-data" };
    if (!input.localHasData && input.cloudHasData) return { status: "needs-decision", reason: "cloud-has-data" };
  }
  return { status: "ready" };
}
