import { appStorage } from "./storage/index.ts";
import { addDays, addMonthsClamped, isDateKey, toDateKey } from "./dateUtils.ts";
import { normalizeReminder } from "./reminderService.ts";
import { taskMatchesTags } from "./tagService.ts";
import type {
  Subtask,
  Task,
  TaskDraft,
  TaskFilter,
  TaskRecurrence,
  TaskSort,
  TaskStat,
  TaskStatus,
} from "../types/index.ts";

const TASK_STORAGE_KEY = "tasks";

export const TASKS_CHANGED_EVENT = "pixeltasks:tasks-changed";

export type TaskUpdate = Partial<
  Pick<
    TaskDraft,
    "title" | "description" | "priority" | "dueDate" | "subtasks" | "recurrence" | "tagIds" | "reminder"
  >
>;

export function normalizeTagIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];

  const ids: string[] = [];
  const seen = new Set<string>();
  for (const entry of input) {
    if (typeof entry !== "string") continue;
    const id = entry.trim();
    if (id.length === 0 || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

export const RECURRENCE_LABELS: Record<TaskRecurrence, string> = {
  none: "Once",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

const VALID_RECURRENCES: TaskRecurrence[] = ["none", "daily", "weekly", "monthly"];

export function isTaskRecurrence(value: unknown): value is TaskRecurrence {
  return typeof value === "string" && (VALID_RECURRENCES as string[]).includes(value);
}

export function normalizeRecurrenceAnchorDay(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 31
    ? value
    : null;
}

function dayOfDateKey(value: string | null | undefined): number | null {
  if (!isDateKey(value)) return null;
  return Number(value.slice(8, 10));
}

function resolveMonthlyAnchorDay(
  tasks: Task[],
  task: Task,
  fallbackDateKey: string,
): number | null {
  const explicitAnchor = normalizeRecurrenceAnchorDay(task.recurrenceAnchorDay);
  if (explicitAnchor !== null) return explicitAnchor;

  // Legacy occurrences have no anchor yet. If this task was generated from a
  // previous monthly occurrence, recover the intended day when the current due
  // date is exactly that month's clamped projection (e.g. Jan 31 -> Feb 28).
  const source = task.recurrenceSourceId
    ? tasks.find((candidate) => candidate.id === task.recurrenceSourceId)
    : undefined;
  const sourceDay = dayOfDateKey(source?.dueDate);
  if (source && sourceDay !== null) {
    const projected = nextRecurrenceDateKey(source.dueDate, "monthly", fallbackDateKey, sourceDay);
    if (projected === task.dueDate) {
      return sourceDay;
    }
  }

  return dayOfDateKey(task.dueDate) ?? dayOfDateKey(fallbackDateKey);
}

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

function buildSubtaskId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `subtask-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function buildSubtask(title: string): Subtask {
  return {
    id: buildSubtaskId(),
    title: title.trim(),
    completed: false,
  };
}

export function normalizeSubtasks(input: unknown): Subtask[] {
  if (!Array.isArray(input)) {
    return [];
  }

  const subtasks: Subtask[] = [];
  const seenIds = new Set<string>();

  for (const entry of input) {
    if (!entry || typeof entry !== "object") continue;

    const record = entry as Partial<Subtask>;
    if (typeof record.id !== "string" || typeof record.title !== "string") continue;

    const title = record.title.trim();
    if (title.length === 0 || seenIds.has(record.id)) continue;

    seenIds.add(record.id);
    subtasks.push({
      id: record.id,
      title,
      completed: record.completed === true,
    });
  }

  return subtasks;
}

export function subtaskProgress(subtasks: Subtask[]): {
  completed: number;
  total: number;
  percent: number;
} {
  const total = subtasks.length;
  const completed = subtasks.filter((subtask) => subtask.completed).length;

  return {
    completed,
    total,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
  };
}

export function buildTask(draft: TaskDraft): Task {
  const now = new Date().toISOString();
  const recurrence = isTaskRecurrence(draft.recurrence) ? draft.recurrence : "none";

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
    subtasks: normalizeSubtasks(draft.subtasks),
    recurrence,
    recurrenceAnchorDay: recurrence === "monthly" ? dayOfDateKey(draft.dueDate) : null,
    recurrenceSourceId: null,
    tagIds: normalizeTagIds(draft.tagIds),
    reminder: normalizeReminder(draft.reminder),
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

    const recurrence = isTaskRecurrence(record.recurrence) ? record.recurrence : "none";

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
      subtasks: normalizeSubtasks(record.subtasks),
      recurrence,
      recurrenceAnchorDay:
        recurrence === "monthly" ? normalizeRecurrenceAnchorDay(record.recurrenceAnchorDay) : null,
      recurrenceSourceId:
        typeof record.recurrenceSourceId === "string" ? record.recurrenceSourceId : null,
      tagIds: normalizeTagIds(record.tagIds),
      reminder: normalizeReminder(record.reminder),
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
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new Event(TASKS_CHANGED_EVENT));
  }
}

export function createTaskInList(tasks: Task[], draft: TaskDraft): Task[] {
  const task = buildTask(draft);
  return [task, ...tasks];
}

export function updateTaskInList(tasks: Task[], id: string, changes: TaskUpdate): Task[] {
  const now = new Date().toISOString();

  return tasks.map((task) => {
    if (task.id !== id) return task;

    const nextRecurrence = isTaskRecurrence(changes.recurrence)
      ? changes.recurrence
      : task.recurrence;
    const nextDueDate = changes.dueDate !== undefined ? changes.dueDate : task.dueDate;
    const dueDateChanged = changes.dueDate !== undefined && changes.dueDate !== task.dueDate;
    const currentAnchorDay = normalizeRecurrenceAnchorDay(task.recurrenceAnchorDay);
    const nextAnchorDay =
      nextRecurrence === "monthly"
        ? task.recurrence !== "monthly" || dueDateChanged || currentAnchorDay === null
          ? dayOfDateKey(nextDueDate)
          : currentAnchorDay
        : null;
    const nextReminder = nextDueDate
      ? changes.reminder !== undefined
        ? normalizeReminder(changes.reminder)
        : task.reminder
      : null;

    return {
      ...task,
      title: changes.title ?? task.title,
      description:
        changes.description !== undefined
          ? changes.description.trim().length > 0
            ? changes.description.trim()
            : task.description
          : task.description,
      priority: changes.priority ?? task.priority,
      dueDate: nextDueDate,
      subtasks: changes.subtasks !== undefined ? normalizeSubtasks(changes.subtasks) : task.subtasks,
      recurrence: nextRecurrence,
      recurrenceAnchorDay: nextAnchorDay,
      tagIds: changes.tagIds !== undefined ? normalizeTagIds(changes.tagIds) : task.tagIds,
      reminder: nextReminder,
      completed: task.completed,
      createdAt: task.createdAt,
      updatedAt: now,
    };
  });
}

/**
 * Computes the due date key for the next occurrence.
 * A missing/invalid due date falls back to `fallbackDateKey` (the completion day).
 * Monthly recurrence reuses `anchorDay` so short months do not permanently drift
 * the intended day (Jan 31 -> Feb 28 -> Mar 31).
 */
export function nextRecurrenceDateKey(
  dueDate: string | null,
  recurrence: TaskRecurrence,
  fallbackDateKey: string,
  anchorDay: number | null = null,
): string | null {
  if (recurrence === "none") return null;

  const baseDateKey = isDateKey(dueDate) ? dueDate : fallbackDateKey;

  if (recurrence === "daily") return addDays(baseDateKey, 1);
  if (recurrence === "weekly") return addDays(baseDateKey, 7);
  return addMonthsClamped(
    baseDateKey,
    1,
    normalizeRecurrenceAnchorDay(anchorDay) ?? undefined,
  );
}

function cloneSubtasksForOccurrence(subtasks: Subtask[]): Subtask[] {
  return subtasks.map((subtask) => ({
    id: buildSubtaskId(),
    title: subtask.title,
    completed: false,
  }));
}

function buildNextOccurrence(task: Task, tasks: Task[], now: Date): Task {
  const fallbackDateKey = toDateKey(now);
  const anchorDay =
    task.recurrence === "monthly"
      ? resolveMonthlyAnchorDay(tasks, task, fallbackDateKey)
      : null;
  const dueDate = nextRecurrenceDateKey(
    task.dueDate,
    task.recurrence,
    fallbackDateKey,
    anchorDay,
  );

  return {
    ...task,
    id: buildTaskId(),
    completed: false,
    status: "todo",
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    dueDate,
    subtasks: cloneSubtasksForOccurrence(task.subtasks),
    recurrenceAnchorDay: task.recurrence === "monthly" ? anchorDay : null,
    recurrenceSourceId: task.id,
    tagIds: [...task.tagIds],
    reminder: task.reminder,
  };
}

function completeTaskInList(tasks: Task[], task: Task, now: Date): Task[] {
  const completedTask: Task = {
    ...task,
    status: "done",
    completed: true,
    recurrenceAnchorDay:
      task.recurrence === "monthly"
        ? resolveMonthlyAnchorDay(tasks, task, toDateKey(now))
        : null,
    updatedAt: now.toISOString(),
  };
  const updated = tasks.map((candidate) => (candidate.id === task.id ? completedTask : candidate));

  if (completedTask.recurrence === "none") {
    return updated;
  }

  // One completed occurrence may only ever create a single follow-up task.
  if (tasks.some((candidate) => candidate.recurrenceSourceId === completedTask.id)) {
    return updated;
  }

  return [buildNextOccurrence(completedTask, tasks, now), ...updated];
}

export function toggleTaskInList(tasks: Task[], id: string, now = new Date()): Task[] {
  const task = tasks.find((candidate) => candidate.id === id);
  if (!task) return tasks;

  if (task.status === "done") {
    return tasks.map((candidate) =>
      candidate.id === id
        ? {
            ...candidate,
            status: "in_progress" as TaskStatus,
            completed: false,
            updatedAt: now.toISOString(),
          }
        : candidate,
    );
  }

  return completeTaskInList(tasks, task, now);
}

export function moveTaskToStatusInList(
  tasks: Task[],
  id: string,
  status: TaskStatus,
  now = new Date(),
): Task[] {
  const task = tasks.find((candidate) => candidate.id === id);
  if (!task) return tasks;

  if (status === "done" && task.status !== "done") {
    return completeTaskInList(tasks, task, now);
  }

  return tasks.map((candidate) =>
    candidate.id === id
      ? { ...candidate, status, completed: status === "done", updatedAt: now.toISOString() }
      : candidate,
  );
}

export function toggleSubtaskInList(
  tasks: Task[],
  taskId: string,
  subtaskId: string,
  now = new Date(),
): Task[] {
  return tasks.map((task) => {
    if (task.id !== taskId) return task;

    return {
      ...task,
      subtasks: task.subtasks.map((subtask) =>
        subtask.id === subtaskId ? { ...subtask, completed: !subtask.completed } : subtask,
      ),
      updatedAt: now.toISOString(),
    };
  });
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
  return tasks
    .filter((task) => task.id !== id)
    .map((task) => (task.recurrenceSourceId === id ? { ...task, recurrenceSourceId: null } : task));
}

/** Removes a tag id from every task while keeping the tasks themselves. */
export function removeTagFromTasksInList(tasks: Task[], tagId: string): Task[] {
  const now = new Date().toISOString();
  return tasks.map((task) =>
    task.tagIds.includes(tagId)
      ? {
          ...task,
          tagIds: task.tagIds.filter((id) => id !== tagId),
          updatedAt: now,
        }
      : task,
  );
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

export function filterTasks(
  tasks: Task[],
  filter: TaskFilter,
  query: string,
  tagIds: readonly string[] = [],
): Task[] {
  const normalizedQuery = query.trim().toLowerCase();

  return tasks.filter((task) => {
    const matchesFilter = filter === "all" || (filter === "active" ? !task.completed : task.completed);
    if (!matchesFilter) {
      return false;
    }

    if (!taskMatchesTags(task, tagIds)) {
      return false;
    }

    if (normalizedQuery.length === 0) {
      return true;
    }

    const haystack = `${task.title}\n${task.description ?? ""}\n${task.subtasks
      .map((subtask) => subtask.title)
      .join("\n")}`.toLowerCase();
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
