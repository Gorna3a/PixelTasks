export type TaskPriority = "high" | "medium" | "low";

export type TaskProgress = "in-progress" | "next-up" | "queued";

export type TaskStatus = "todo" | "in_progress" | "done";

export type TaskFilter = "all" | "active" | "completed";

export type TaskSort = "created" | "due" | "priority";

export type TaskRecurrence = "none" | "daily" | "weekly" | "monthly";

export interface TaskReminder {
  /** Local wall-clock time in HH:mm. */
  time: string;
  /** Whole days before the due date. 0 means the due date itself. */
  daysBefore: number;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskPreview {
  id: string;
  title: string;
  project: string;
  dueLabel: string;
  priority: TaskPriority;
  progress: TaskProgress;
}

export interface TaskStat {
  id: string;
  label: string;
  value: number;
  note: string;
  tone: "accent" | "orange" | "yellow";
  ratio?: number;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
  dueDate: string | null;
  projectId?: string | null;
  status: TaskStatus;
  subtasks: Subtask[];
  recurrence: TaskRecurrence;
  recurrenceAnchorDay: number | null;
  recurrenceSourceId: string | null;
  tagIds: string[];
  reminder: TaskReminder | null;
}

export interface TaskDraft {
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string | null;
  projectId?: string | null;
  subtasks?: Subtask[];
  recurrence?: TaskRecurrence;
  tagIds?: string[];
  reminder?: TaskReminder | null;
}
