import { isDateKey } from "./dateUtils.ts";
import type { Task, TaskReminder } from "../types/index.ts";

/** How late a missed reminder may still surface after an app restart. */
export const REMINDER_GRACE_MS = 24 * 60 * 60 * 1000;

/** Safety resync cadence while the app is open. */
export const REMINDER_TICK_MS = 30_000;

const MAX_DAYS_BEFORE = 30;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export interface ReminderStateEntry {
  signature: string;
  notifiedAt: string;
}

export type ReminderState = Record<string, ReminderStateEntry>;

export type ReminderEvaluationStatus =
  | "upcoming"
  | "due"
  | "stale"
  | "notified"
  | "inactive";

export interface ReminderEvaluation {
  task: Task;
  reminderAt: Date;
  status: ReminderEvaluationStatus;
}

export function normalizeReminderTime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return TIME_RE.test(trimmed) ? trimmed : null;
}

export function normalizeReminder(value: unknown): TaskReminder | null {
  if (!value || typeof value !== "object") return null;

  const record = value as Partial<TaskReminder>;
  const time = normalizeReminderTime(record.time);
  if (time === null) return null;

  const daysBefore = record.daysBefore;
  if (
    typeof daysBefore !== "number" ||
    !Number.isInteger(daysBefore) ||
    daysBefore < 0 ||
    daysBefore > MAX_DAYS_BEFORE
  ) {
    return null;
  }

  return { time, daysBefore };
}

export function reminderSignature(task: Task): string | null {
  const reminder = normalizeReminder(task.reminder);
  if (!reminder || !isDateKey(task.dueDate)) return null;
  return `${task.dueDate}|${reminder.daysBefore}|${reminder.time}`;
}

/**
 * Local wall-clock reminder time. Recomputing this on each evaluation keeps
 * reminders correct across timezone changes and after an app restart.
 */
export function reminderAt(task: Pick<Task, "dueDate" | "reminder">): Date | null {
  const reminder = normalizeReminder(task.reminder);
  if (!reminder || !isDateKey(task.dueDate)) return null;

  const [year, month, day] = task.dueDate.split("-").map(Number);
  const [hours, minutes] = reminder.time.split(":").map(Number);
  const at = new Date(year, month - 1, day, hours, minutes, 0, 0);
  at.setDate(at.getDate() - reminder.daysBefore);
  return at;
}

export function isReminderNotified(state: ReminderState, task: Task): boolean {
  const signature = reminderSignature(task);
  if (signature === null) return false;
  return state[task.id]?.signature === signature;
}

export function markReminderNotified(
  state: ReminderState,
  task: Task,
  notifiedAt = new Date().toISOString(),
): ReminderState {
  const signature = reminderSignature(task);
  if (signature === null) return state;
  return {
    ...state,
    [task.id]: { signature, notifiedAt },
  };
}

/**
 * Drops state for deleted tasks and for reminders whose due date, offset or
 * time changed. A changed signature becomes eligible for a new notification.
 */
export function reconcileReminderState(
  state: ReminderState,
  tasks: Task[],
): ReminderState {
  const signatures = new Map<string, string>();
  for (const task of tasks) {
    const signature = reminderSignature(task);
    if (signature !== null) signatures.set(task.id, signature);
  }

  let changed = false;
  const next: ReminderState = {};
  for (const [taskId, entry] of Object.entries(state)) {
    const signature = signatures.get(taskId);
    if (signature === undefined || signature !== entry.signature) {
      changed = true;
      continue;
    }
    next[taskId] = entry;
  }

  return changed ? next : state;
}

export function evaluateReminders(
  tasks: Task[],
  state: ReminderState,
  now = new Date(),
  graceMs = REMINDER_GRACE_MS,
): ReminderEvaluation[] {
  const nowMs = now.getTime();
  const evaluations: ReminderEvaluation[] = [];

  for (const task of tasks) {
    const at = reminderAt(task);
    if (!at) continue;

    let status: ReminderEvaluationStatus;
    if (task.completed) {
      status = "inactive";
    } else if (isReminderNotified(state, task)) {
      status = "notified";
    } else if (nowMs < at.getTime()) {
      status = "upcoming";
    } else if (nowMs - at.getTime() <= graceMs) {
      status = "due";
    } else {
      status = "stale";
    }

    evaluations.push({ task, reminderAt: at, status });
  }

  return evaluations;
}

export function formatReminderLabel(reminder: TaskReminder | null): string | null {
  if (!reminder) return null;
  const dayLabel =
    reminder.daysBefore === 0
      ? "Due day"
      : reminder.daysBefore === 1
        ? "1 day before"
        : `${reminder.daysBefore} days before`;
  return `${dayLabel} // ${reminder.time}`;
}
