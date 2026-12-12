import { appStorage } from "./storage";
import { loadTasks } from "./taskService";
import { loadProjects } from "./projectService";
import { loadTags } from "./tagService";

export type AccountMode = "unset" | "local" | "cloud";

const KEY = "account.mode";

export async function loadAccountMode(): Promise<AccountMode> {
  const stored = await appStorage.get<AccountMode>(KEY);
  if (stored === "local" || stored === "cloud" || stored === "unset") return stored;

  // Migration for existing installations: if any local data exists, default to local.
  try {
    const [tasks, projects, tags] = await Promise.all([loadTasks(), loadProjects(), loadTags()]);
    const hasData = tasks.length > 0 || projects.length > 0 || tags.length > 0;
    if (hasData) {
      await appStorage.set(KEY, "local");
      return "local";
    }
  } catch {
    // If storage can't be read, fall back to unset (welcome) rather than guessing.
  }

  return "unset";
}

export async function saveAccountMode(mode: AccountMode): Promise<void> {
  await appStorage.set(KEY, mode);
}
