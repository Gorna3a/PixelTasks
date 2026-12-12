import { appStorage } from "./storage/index.ts";
import type { Tag, Task } from "../types/index.ts";

const TAG_STORAGE_KEY = "tags";

export const TAGS_CHANGED_EVENT = "pixeltasks:tags-changed";
const MAX_TAG_NAME_LENGTH = 32;

function buildTagId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `tag-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Tags are stored without a leading "#", with collapsed whitespace and a
 * bounded length. Empty values normalize to "" and are rejected by validation.
 */
export function normalizeTagName(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^#+/, "")
    .trim()
    .slice(0, MAX_TAG_NAME_LENGTH);
}

function tagNameKey(value: string): string {
  return normalizeTagName(value).toLocaleLowerCase();
}

export function findDuplicateTagName(
  tags: Tag[],
  name: string,
  ignoreId?: string,
): Tag | null {
  const key = tagNameKey(name);
  if (key.length === 0) return null;

  return (
    tags.find((tag) => tag.id !== ignoreId && tagNameKey(tag.name) === key) ?? null
  );
}

/** Returns a human-readable error, or null when the name is valid. */
export function validateTagName(
  tags: Tag[],
  name: string,
  ignoreId?: string,
): string | null {
  if (normalizeTagName(name).length === 0) {
    return "Tag name is required.";
  }
  if (findDuplicateTagName(tags, name, ignoreId)) {
    return "A tag with that name already exists.";
  }
  return null;
}

export function buildTag(name: string): Tag {
  const now = new Date().toISOString();
  return {
    id: buildTagId(),
    name: normalizeTagName(name),
    createdAt: now,
    updatedAt: now,
  };
}

export function createTagInList(tags: Tag[], name: string): Tag[] {
  return [...tags, buildTag(name)];
}

export function renameTagInList(tags: Tag[], id: string, name: string): Tag[] {
  const normalized = normalizeTagName(name);
  return tags.map((tag) =>
    tag.id === id
      ? { ...tag, name: normalized, updatedAt: new Date().toISOString() }
      : tag,
  );
}

export function deleteTagFromList(tags: Tag[], id: string): Tag[] {
  return tags.filter((tag) => tag.id !== id);
}

export function normalizeStoredTags(stored: unknown): Tag[] {
  if (!Array.isArray(stored)) {
    return [];
  }

  const now = new Date().toISOString();
  const tags: Tag[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();

  for (const entry of stored) {
    if (!entry || typeof entry !== "object") continue;

    const record = entry as Partial<Tag>;
    if (typeof record.id !== "string" || typeof record.name !== "string") continue;

    const name = normalizeTagName(record.name);
    const nameKey = tagNameKey(name);
    if (name.length === 0 || seenIds.has(record.id) || seenNames.has(nameKey)) continue;

    seenIds.add(record.id);
    seenNames.add(nameKey);
    tags.push({
      id: record.id,
      name,
      createdAt: typeof record.createdAt === "string" ? record.createdAt : now,
      updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : now,
    });
  }

  return tags;
}

export async function loadTags(): Promise<Tag[]> {
  const stored = await appStorage.get<unknown>(TAG_STORAGE_KEY);
  return normalizeStoredTags(stored);
}

export async function persistTags(tags: Tag[]): Promise<void> {
  await appStorage.set<Tag[]>(TAG_STORAGE_KEY, tags);
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new Event(TAGS_CHANGED_EVENT));
  }
}

/** A task matches when it has at least one of the selected tag ids. */
export function taskMatchesTags(task: Task, tagIds: readonly string[]): boolean {
  if (tagIds.length === 0) return true;
  return tagIds.some((tagId) => task.tagIds.includes(tagId));
}

export function filterTasksByTags(tasks: Task[], tagIds: readonly string[]): Task[] {
  if (tagIds.length === 0) return tasks;
  return tasks.filter((task) => taskMatchesTags(task, tagIds));
}
