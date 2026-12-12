import { appStorage } from "./storage";
import type { Project, ProjectDraft } from "../types";

const PROJECT_STORAGE_KEY = "projects";

export const PROJECTS_CHANGED_EVENT = "pixeltasks:projects-changed";

function buildProjectId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `project-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function buildProject(draft: ProjectDraft): Project {
  const now = new Date().toISOString();

  return {
    id: buildProjectId(),
    name: draft.name.trim(),
    description: draft.description.trim().length > 0 ? draft.description.trim() : null,
    color: draft.color,
    createdAt: now,
    updatedAt: now,
    dueDate: draft.dueDate,
  };
}

export async function loadProjects(): Promise<Project[]> {
  const stored = await appStorage.get<Project[]>(PROJECT_STORAGE_KEY);

  if (!Array.isArray(stored)) {
    return [];
  }

  return stored.filter(
    (project) =>
      project &&
      typeof project.id === "string" &&
      typeof project.name === "string" &&
      typeof project.color === "string",
  );
}

export async function persistProjects(projects: Project[]): Promise<void> {
  await appStorage.set<Project[]>(PROJECT_STORAGE_KEY, projects);
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new Event(PROJECTS_CHANGED_EVENT));
  }
}

export function createProjectInList(projects: Project[], draft: ProjectDraft): Project[] {
  const project = buildProject(draft);
  return [...projects, project];
}

export function updateProjectInList(
  projects: Project[],
  id: string,
  changes: Partial<Pick<ProjectDraft, "name" | "description" | "color" | "dueDate">>,
): Project[] {
  const now = new Date().toISOString();

  return projects.map((project) =>
    project.id === id
      ? {
          ...project,
          name: changes.name?.trim() || project.name,
          description: changes.description !== undefined ? (changes.description.trim().length > 0 ? changes.description.trim() : null) : project.description,
          color: changes.color ?? project.color,
          dueDate: changes.dueDate !== undefined ? changes.dueDate : project.dueDate,
          updatedAt: now,
        }
      : project,
  );
}

export function deleteProjectFromList(projects: Project[], id: string): Project[] {
  return projects.filter((project) => project.id !== id);
}
