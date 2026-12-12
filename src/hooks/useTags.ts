import { useCallback, useEffect, useRef, useState } from "react";
import {
  buildTag,
  deleteTagFromList,
  loadTags,
  persistTags,
  renameTagInList,
  validateTagName,
} from "../services/tagService";
import type { Tag } from "../types";

export function useTags() {
  const [tags, setTags] = useState<Tag[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [tagError, setTagError] = useState<string | null>(null);

  const tagsRef = useRef<Tag[]>([]);
  tagsRef.current = tags;

  const commitTags = useCallback(async (next: Tag[]) => {
    tagsRef.current = next;
    setTags(next);
    try {
      await persistTags(next);
      setSaveError(null);
    } catch {
      setSaveError("Local tag storage failed. Changes are kept for this session.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    setStatus("loading");
    loadTags()
      .then((loaded) => {
        if (cancelled) return;
        tagsRef.current = loaded;
        setTags(loaded);
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setError("Tag data could not be loaded from local storage.");
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const createTag = useCallback(
    async (name: string): Promise<Tag | null> => {
      const problem = validateTagName(tagsRef.current, name);
      if (problem) {
        setTagError(problem);
        return null;
      }

      const tag = buildTag(name);
      await commitTags([...tagsRef.current, tag]);
      setTagError(null);
      return tag;
    },
    [commitTags],
  );

  const renameTag = useCallback(
    async (id: string, name: string): Promise<boolean> => {
      const problem = validateTagName(tagsRef.current, name, id);
      if (problem) {
        setTagError(problem);
        return false;
      }

      const next = renameTagInList(tagsRef.current, id, name);
      await commitTags(next);
      setTagError(null);
      return true;
    },
    [commitTags],
  );

  const deleteTag = useCallback(
    async (id: string): Promise<void> => {
      const next = deleteTagFromList(tagsRef.current, id);
      if (next === tagsRef.current) return;
      await commitTags(next);
      setTagError(null);
    },
    [commitTags],
  );

  return {
    tags,
    status,
    error,
    saveError,
    tagError,
    clearTagError: () => setTagError(null),
    createTag,
    renameTag,
    deleteTag,
  };
}
