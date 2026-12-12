import test from "node:test";
import assert from "node:assert/strict";
import {
  createTagInList,
  deleteTagFromList,
  findDuplicateTagName,
  normalizeStoredTags,
  normalizeTagName,
  renameTagInList,
  validateTagName,
} from "./tagService.ts";

test("normalizeTagName trims, collapses whitespace and strips leading hash", () => {
  assert.equal(normalizeTagName("  ##Home   chores  "), "Home chores");
  assert.equal(normalizeTagName("   "), "");
});

test("tag creation and rename prevent duplicate names case-insensitively", () => {
  const tags = createTagInList([], "Work");
  assert.equal(tags.length, 1);

  const duplicate = validateTagName(tags, " work ");
  assert.equal(duplicate, "A tag with that name already exists.");
  assert.ok(findDuplicateTagName(tags, "WORK"));

  const renamed = renameTagInList(tags, tags[0].id, "Personal");
  assert.equal(renamed[0].name, "Personal");
  assert.equal(validateTagName(renamed, "personal", renamed[0].id), null);
});

test("deleteTagFromList removes only the selected tag", () => {
  const tags = renameTagInList(createTagInList(createTagInList([], "One"), "Two"), "missing", "Nope");
  const idToDelete = tags[0].id;
  const next = deleteTagFromList(tags, idToDelete);
  assert.equal(next.length, 1);
  assert.notEqual(next[0].id, idToDelete);
});

test("normalizeStoredTags drops invalid, duplicate and malformed records", () => {
  const tags = normalizeStoredTags([
    { id: "t1", name: "Work", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" },
    { id: "t2", name: " work ", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" },
    { id: "t1", name: "Duplicate Id", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" },
    { id: "t3", name: "   " },
    null,
    42,
  ]);

  assert.deepEqual(tags.map((t) => ({ id: t.id, name: t.name })), [{ id: "t1", name: "Work" }]);
});
