import { useCallback, useEffect, useRef, useState } from "react";
import {
  deleteProjectFromList,
  loadProjects,
  persistProjects,
  updateProjectInList,
} from "../services/projectService";
import type { Project, ProjectDraft } from "../types";

type ProjectStatus = "idle" | "loading" | "ready" | "error";

export function useProjects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [status, setStatus] = useState<ProjectStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const projectsRef = useRef<Project[]>([]);
  projectsRef.current = projects;

  const commitProjects = useCallback(async (next: Project[]) => {
    projectsRef.current = next;
    setProjects(next);
    try {
      await persistProjects(next);
      setSaveError(null);
    } catch {
      setSaveError("Local project storage failed. Changes are kept for this session.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    loadProjects()
      .then((loaded) => {
        if (cancelled) return;
        projectsRef.current = loaded;
        setProjects(loaded);
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setError("Project data could not be loaded from local storage.");
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const createProject = useCallback(
    async (draft: ProjectDraft): Promise<Project> => {
      const project: Project = {
        id: `project-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        name: draft.name.trim(),
        description: draft.description.trim().length > 0 ? draft.description.trim() : null,
        color: draft.color,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        dueDate: draft.dueDate,
      };
      await commitProjects([...projectsRef.current, project]);
      return project;
    },
    [commitProjects],
  );

  const updateProject = useCallback(
    async (id: string, changes: Partial<Pick<ProjectDraft, "name" | "description" | "color" | "dueDate">>) => {
      const next = updateProjectInList(projectsRef.current, id, changes);
      if (next === projectsRef.current) return null;
      await commitProjects(next);
      return projectsRef.current.find((project) => project.id === id) ?? null;
    },
    [commitProjects],
  );

  const deleteProject = useCallback(
    async (id: string) => {
      const next = deleteProjectFromList(projectsRef.current, id);
      if (next === projectsRef.current) return;
      await commitProjects(next);
    },
    [commitProjects],
  );

  return { projects, status, error, saveError, createProject, updateProject, deleteProject };
}
