import { useCallback, useEffect, useRef, useState } from "react";
import {
  assignTaskToProjectInList,
  buildTask,
  deleteTaskFromList,
  loadTasks,
  moveTaskToStatusInList,
  persistTasks,
  removeTagFromTasksInList,
  toggleSubtaskInList,
  toggleTaskInList,
  updateTaskInList,
} from "../services/taskService";
import type { TaskUpdate } from "../services/taskService";
import type { Task, TaskDraft, TaskStatus } from "../types";

type TaskStatusValue = TaskStatus;

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const tasksRef = useRef<Task[]>([]);
  tasksRef.current = tasks;

  const commitTasks = useCallback(async (next: Task[]) => {
    tasksRef.current = next;
    setTasks(next);
    try {
      await persistTasks(next);
      setSaveError(null);
    } catch {
      setSaveError("Local task storage failed. Changes are kept for this session.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    loadTasks()
      .then((loaded) => {
        if (cancelled) return;
        tasksRef.current = loaded;
        setTasks(loaded);
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setError("Task data could not be loaded from local storage.");
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const createTask = useCallback(
    async (draft: TaskDraft): Promise<Task> => {
      const task = buildTask(draft);
      await commitTasks([task, ...tasksRef.current]);
      return task;
    },
    [commitTasks],
  );

  const updateTask = useCallback(
    async (id: string, changes: TaskUpdate) => {
      const next = updateTaskInList(tasksRef.current, id, changes);
      if (next === tasksRef.current) return null;
      await commitTasks(next);
      return tasksRef.current.find((task) => task.id === id) ?? null;
    },
    [commitTasks],
  );

  const toggleTask = useCallback(
    async (id: string) => {
      const next = toggleTaskInList(tasksRef.current, id);
      if (next === tasksRef.current) return null;
      await commitTasks(next);
      return tasksRef.current.find((task) => task.id === id) ?? null;
    },
    [commitTasks],
  );

  const toggleSubtask = useCallback(
    async (taskId: string, subtaskId: string) => {
      const next = toggleSubtaskInList(tasksRef.current, taskId, subtaskId);
      if (next === tasksRef.current) return null;
      await commitTasks(next);
      return tasksRef.current.find((task) => task.id === taskId) ?? null;
    },
    [commitTasks],
  );

  const moveTaskStatus = useCallback(
    async (id: string, status: TaskStatusValue) => {
      const next = moveTaskToStatusInList(tasksRef.current, id, status);
      if (next === tasksRef.current) return null;
      await commitTasks(next);
      return tasksRef.current.find((task) => task.id === id) ?? null;
    },
    [commitTasks],
  );

  const assignTaskToProject = useCallback(
    async (id: string, projectId: string | null) => {
      const next = assignTaskToProjectInList(tasksRef.current, id, projectId);
      if (next === tasksRef.current) return;
      await commitTasks(next);
    },
    [commitTasks],
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const next = deleteTaskFromList(tasksRef.current, id);
      if (next === tasksRef.current) return;
      await commitTasks(next);
    },
    [commitTasks],
  );

  const removeTagFromTasks = useCallback(
    async (tagId: string) => {
      const next = removeTagFromTasksInList(tasksRef.current, tagId);
      if (next === tasksRef.current) return;
      await commitTasks(next);
    },
    [commitTasks],
  );

  return {
    tasks,
    status,
    error,
    saveError,
    createTask,
    updateTask,
    toggleTask,
    toggleSubtask,
    moveTaskStatus,
    assignTaskToProject,
    deleteTask,
    removeTagFromTasks,
  };
}
