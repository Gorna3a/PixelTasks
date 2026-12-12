import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateReminders,
  markReminderNotified,
  normalizeReminder,
  reconcileReminderState,
  reminderAt,
  reminderSignature,
} from "./reminderService.ts";
import type { Task } from "../types/task.ts";

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: "task-1",
    title: "Sample",
    description: null,
    priority: "medium",
    completed: false,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    dueDate: "2026-12-05",
    projectId: null,
    status: "todo",
    subtasks: [],
    recurrence: "none",
    recurrenceAnchorDay: null,
    recurrenceSourceId: null,
    tagIds: [],
    reminder: { time: "09:00", daysBefore: 0 },
    ...overrides,
  };
}

test("normalizeReminder accepts valid reminders and rejects invalid ones", () => {
  assert.deepEqual(normalizeReminder({ time: "09:30", daysBefore: 1 }), { time: "09:30", daysBefore: 1 });
  assert.equal(normalizeReminder({ time: "9:30", daysBefore: 1 }), null);
  assert.equal(normalizeReminder({ time: "09:30", daysBefore: -1 }), null);
  assert.equal(normalizeReminder({ time: "09:30", daysBefore: 1.5 }), null);
  assert.equal(normalizeReminder(null), null);
});

test("reminderAt uses local due date, offset, and time", () => {
  const at = reminderAt(task({ dueDate: "2026-12-05", reminder: { time: "08:15", daysBefore: 2 } }));
  assert.ok(at);
  assert.equal(at?.getFullYear(), 2026);
  assert.equal(at?.getMonth(), 11);
  assert.equal(at?.getDate(), 3);
  assert.equal(at?.getHours(), 8);
  assert.equal(at?.getMinutes(), 15);
});

test("evaluateReminders marks due, upcoming, stale and notified reminders", () => {
  const dueTask = task({ id: "due", dueDate: "2026-12-05", reminder: { time: "09:00", daysBefore: 0 } });
  const upcomingTask = task({ id: "upcoming", dueDate: "2026-12-06", reminder: { time: "09:00", daysBefore: 0 } });
  const staleTask = task({ id: "stale", dueDate: "2026-12-01", reminder: { time: "09:00", daysBefore: 0 } });
  const notifiedTask = task({ id: "notified", dueDate: "2026-12-05", reminder: { time: "09:00", daysBefore: 0 } });

  const state = markReminderNotified({}, notifiedTask, "2026-12-05T09:00:00.000Z");
  const now = new Date(2026, 11, 5, 9, 5, 0);

  const results = evaluateReminders([dueTask, upcomingTask, staleTask, notifiedTask], state, now);
  assert.deepEqual(results.map((r) => [r.task.id, r.status]), [
    ["due", "due"],
    ["upcoming", "upcoming"],
    ["stale", "stale"],
    ["notified", "notified"],
  ]);
});

test("reminder state resets when schedule changes and drops deleted tasks", () => {
  const original = task({ id: "t1", dueDate: "2026-12-05", reminder: { time: "09:00", daysBefore: 0 } });
  const state = markReminderNotified({}, original, "2026-12-05T09:00:00.000Z");

  const rescheduled = { ...original, reminder: { time: "10:00", daysBefore: 0 } };
  const reconciled = reconcileReminderState(state, [rescheduled]);
  assert.deepEqual(reconciled, {});

  const signature = reminderSignature(original);
  assert.ok(signature);
  assert.deepEqual(reconcileReminderState(state, []), {});
});

test("completed or missing-due-date reminders are inactive", () => {
  const completed = task({ id: "done", completed: true, status: "done" });
  const noDueDate = task({ id: "nodue", dueDate: null });
  const results = evaluateReminders([completed, noDueDate], {}, new Date(2026, 11, 5, 12, 0, 0));
  assert.deepEqual(results.map((r) => [r.task.id, r.status]), [["done", "inactive"]]);
});
