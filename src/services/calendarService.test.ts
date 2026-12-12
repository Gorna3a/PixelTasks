import test from "node:test";
import assert from "node:assert/strict";
import { filterCalendarTasks, groupTasksByDate, overdueTasks, tasksForDate, upcomingTasks } from "./calendarService.ts";
import type { Task } from "../types/task.ts";

function task(overrides: Partial<Task>): Task {
  return {
    id: overrides.id ?? "t1",
    title: overrides.title ?? "Task",
    description: null,
    priority: overrides.priority ?? "medium",
    completed: overrides.completed ?? false,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    dueDate: overrides.dueDate ?? "2026-12-05",
    projectId: overrides.projectId ?? null,
    status: overrides.completed ? "done" : "todo",
    subtasks: [],
    recurrence: "none",
    recurrenceAnchorDay: null,
    recurrenceSourceId: null,
    tagIds: overrides.tagIds ?? [],
    reminder: overrides.reminder ?? null,
    ...overrides,
  };
}

test("filterCalendarTasks applies status, priority and project filters", () => {
  const tasks = [
    task({ id: "1", priority: "high", projectId: "p1" }),
    task({ id: "2", priority: "low", projectId: null, completed: true, status: "done" }),
    task({ id: "3", priority: "medium", projectId: "p2" }),
  ];

  assert.deepEqual(filterCalendarTasks(tasks, { status: "active", priority: "all", projectId: "all", tagIds: [] }).map((t) => t.id), ["1", "3"]);
  assert.deepEqual(filterCalendarTasks(tasks, { status: "all", priority: "high", projectId: "all", tagIds: [] }).map((t) => t.id), ["1"]);
  assert.deepEqual(filterCalendarTasks(tasks, { status: "all", priority: "all", projectId: "standalone", tagIds: [] }).map((t) => t.id), ["2"]);
  assert.deepEqual(filterCalendarTasks(tasks, { status: "all", priority: "all", projectId: "p2", tagIds: [] }).map((t) => t.id), ["3"]);
});

test("filterCalendarTasks filters by selected tags", () => {
  const tasks = [
    task({ id: "1", tagIds: ["work"] }),
    task({ id: "2", tagIds: ["home"] }),
    task({ id: "3", tagIds: ["work", "home"] }),
  ];
  assert.deepEqual(filterCalendarTasks(tasks, { status: "all", priority: "all", projectId: "all", tagIds: ["work"] }).map((t) => t.id), ["1", "3"]);
  assert.deepEqual(filterCalendarTasks(tasks, { status: "all", priority: "all", projectId: "all", tagIds: ["work", "home"] }).map((t) => t.id), ["1", "2", "3"]);
});

test("tasksForDate and groupTasksByDate use dueDate keys", () => {
  const tasks = [
    task({ id: "1", dueDate: "2026-12-05", title: "B" }),
    task({ id: "2", dueDate: "2026-12-05", title: "A" }),
    task({ id: "3", dueDate: "2026-12-06", title: "C" }),
  ];

  assert.deepEqual(tasksForDate(tasks, "2026-12-05").map((t) => t.id), ["2", "1"]);
  const grouped = groupTasksByDate(tasks);
  assert.deepEqual(grouped.get("2026-12-06")?.map((t) => t.id), ["3"]);
});

test("overdue and upcoming exclude completed tasks", () => {
  const tasks = [
    task({ id: "overdue", dueDate: "2026-12-01" }),
    task({ id: "done-overdue", dueDate: "2026-12-01", completed: true, status: "done" }),
    task({ id: "today", dueDate: "2026-12-05" }),
    task({ id: "soon", dueDate: "2026-12-07" }),
  ];

  // todayKey is dynamic; overdue/upcoming use real today, so only assert completed exclusion by structure.
  assert.equal(overdueTasks(tasks).every((t) => !t.completed), true);
  assert.equal(upcomingTasks(tasks).every((t) => !t.completed), true);
  assert.equal(overdueTasks(tasks).some((t) => t.id === "done-overdue"), false);
});
