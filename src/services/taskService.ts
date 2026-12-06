import { appStorage } from "./storage/index.ts";
import type { Task, TaskDraft, TaskFilter, TaskSort, TaskStat, TaskStatus } from "../types/index.ts";

const TASK_STORAGE_KEY = "tasks";

export const PRIORITY_ORDER: Record<string, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export const PRIORITY_LABELS: Record<string, string> = {
  high: "High",
  medium: "Med",
  low: "Low",
};

export function taskPriorityTone(priority: string): "accent" | "orange" | "yellow" {
  if (priority === "high") return "orange";
  if (priority === "medium") return "yellow";
  return "accent";
}

function buildTaskId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function buildTask(draft: TaskDraft): Task {
  const now = new Date().toISOString();

  return {
    id: buildTaskId(),
    title: draft.title,
    description: draft.description.trim().length > 0 ? draft.description.trim() : null,
    priority: draft.priority,
    completed: false,
    createdAt: now,
    updatedAt: now,
    dueDate: draft.dueDate,
    projectId: draft.projectId ?? null,
    status: "todo",
  };
}

export function normalizeStoredTasks(stored: unknown): Task[] {
  if (!Array.isArray(stored)) {
    return [];
  }

  const validTaskStatuses: TaskStatus[] = ["todo", "in_progress", "done"];
  const normalized: Task[] = [];

  for (const entry of stored) {
    const record = (entry ?? {}) as Partial<Task>;
    const status: TaskStatus =
      record.status === "todo" || record.status === "in_progress" || record.status === "done"
        ? record.status
        : record.completed === true
          ? "done"
          : "todo";

    if (
      typeof record.id !== "string" ||
      typeof record.title !== "string" ||
      (record.priority !== "high" && record.priority !== "medium" && record.priority !== "low") ||
      typeof record.createdAt !== "string" ||
      typeof record.updatedAt !== "string" ||
      !validTaskStatuses.includes(status)
    ) {
      continue;
    }

    normalized.push({
      id: record.id,
      title: record.title,
      description: typeof record.description === "string" && record.description.length > 0 ? record.description : null,
      priority: record.priority,
      completed: status === "done",
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      dueDate: typeof record.dueDate === "string" ? record.dueDate : null,
      projectId: typeof record.projectId === "string" ? record.projectId : null,
      status,
    });
  }

  return normalized;
}

export async function loadTasks(): Promise<Task[]> {
  const stored = await appStorage.get<unknown>(TASK_STORAGE_KEY);
  return normalizeStoredTasks(stored);
}

export async function persistTasks(tasks: Task[]): Promise<void> {
  await appStorage.set<Task[]>(TASK_STORAGE_KEY, tasks);
}

export function createTaskInList(tasks: Task[], draft: TaskDraft): Task[] {
  const task = buildTask(draft);
  return [task, ...tasks];
}

export function updateTaskInList(
  tasks: Task[],
  id: string,
  changes: Partial<Pick<TaskDraft, "title" | "description" | "priority" | "dueDate">>,
): Task[] {
  const now = new Date().toISOString();

  return tasks.map((task) =>
    task.id === id
      ? {
          ...task,
          title: changes.title ?? task.title,
          description:
            changes.description !== undefined
              ? changes.description.trim().length > 0
                ? changes.description.trim()
                : task.description
              : task.description,
          priority: changes.priority ?? task.priority,
          dueDate: changes.dueDate !== undefined ? changes.dueDate : task.dueDate,
          completed: task.completed,
          createdAt: task.createdAt,
          updatedAt: now,
        }
      : task,
  );
}

export function toggleTaskInList(tasks: Task[], id: string): Task[] {
  const now = new Date().toISOString();

  return tasks.map((task) => {
    if (task.id !== id) {
      return task;
    }

    if (task.status === "done") {
      return { ...task, status: "in_progress" as TaskStatus, completed: false, updatedAt: now };
    }

    return { ...task, status: "done" as TaskStatus, completed: true, updatedAt: now };
  });
}

export function moveTaskToStatusInList(tasks: Task[], id: string, status: TaskStatus): Task[] {
  const now = new Date().toISOString();

  return tasks.map((task) =>
    task.id === id
      ? { ...task, status, completed: status === "done", updatedAt: now }
      : task,
  );
}

export function assignTaskToProjectInList(
  tasks: Task[],
  id: string,
  projectId: string | null,
): Task[] {
  const now = new Date().toISOString();

  return tasks.map((task) =>
    task.id === id ? { ...task, projectId, updatedAt: now } : task,
  );
}

export function clearProjectIdFromTasks(tasks: Task[], projectId: string): Task[] {
  return tasks.map((task) =>
    task.projectId === projectId ? { ...task, projectId: null, updatedAt: new Date().toISOString() } : task,
  );
}

export function deleteTaskFromList(tasks: Task[], id: string): Task[] {
  return tasks.filter((task) => task.id !== id);
}

export function taskStats(tasks: Task[]): TaskStat[] {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed).length;
  const pending = total - completed;
  const ratio = total > 0 ? completed / total : 0;

  return [
    {
      id: "total",
      label: "Total tasks",
      value: total,
      note: "ALL TIME",
      tone: "accent",
      ratio: total > 0 ? 1 : 0,
    },
    {
      id: "done",
      label: "Completed tasks",
      value: completed,
      note: `${total > 0 ? Math.round(ratio * 100) : 0}% DONE`,
      tone: "yellow",
      ratio,
    },
    {
      id: "pending",
      label: "Pending tasks",
      value: pending,
      note: "OPEN",
      tone: "orange",
      ratio: total > 0 ? pending / total : 0,
    },
  ];
}

export function filterTasks(tasks: Task[], filter: TaskFilter, query: string): Task[] {
  const normalizedQuery = query.trim().toLowerCase();

  return tasks.filter((task) => {
    const matchesFilter = filter === "all" || (filter === "active" ? !task.completed : task.completed);
    if (!matchesFilter) {
      return false;
    }

    if (normalizedQuery.length === 0) {
      return true;
    }

    const haystack = `${task.title}\n${task.description ?? ""}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

export function sortTasks(tasks: Task[], sort: TaskSort): Task[] {
  const sorted = [...tasks];

  if (sort === "created") {
    sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return sorted;
  }

  if (sort === "due") {
    sorted.sort((a, b) => {
      const aDue = a.dueDate ?? "9999-99-99";
      const bDue = b.dueDate ?? "9999-99-99";
      return aDue.localeCompare(bDue);
    });
    return sorted;
  }

  sorted.sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || b.createdAt.localeCompare(a.createdAt),
  );
  return sorted;
}

export function formatDueLabel(task: Task): string {
  if (!task.dueDate) return "No due date";

  const date = new Date(`${task.dueDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return task.dueDate;

  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
}

export function formatTaskTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit" }).toUpperCase();
}

export function projectProgress(tasks: Task[], projectId: string): {
  total: number;
  completed: number;
  pending: number;
  progress: number;
} {
  const projectTasks = tasks.filter((task) => task.projectId === projectId);
  const completed = projectTasks.filter((task) => task.completed).length;
  const pending = projectTasks.length - completed;

  return {
    total: projectTasks.length,
    completed,
    pending,
    progress: projectTasks.length > 0 ? Math.round((completed / projectTasks.length) * 100) : 0,
  };
}
