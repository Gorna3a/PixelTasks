import test from "node:test";
import assert from "node:assert/strict";
import {
  assignTaskToProjectInList,
  clearProjectIdFromTasks,
  createTaskInList,
  deleteTaskFromList,
  filterTasks,
  moveTaskToStatusInList,
  nextRecurrenceDateKey,
  normalizeStoredTasks,
  projectProgress,
  subtaskProgress,
  toggleSubtaskInList,
  toggleTaskInList,
  updateTaskInList,
} from "./taskService.ts";
import type { Subtask, Task } from "../types/task.ts";

function sampleTask(overrides: Partial<Task> = {}): Task {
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
    recurrenceSourceId: null,
    ...overrides,
  };
}

function sampleSubtask(overrides: Partial<Subtask> = {}): Subtask {
  return {
    id: "subtask-1",
    title: "Step",
    completed: false,
    ...overrides,
  };
}

test("createTaskInList creates a todo task with optional project and due date", () => {
  const tasks = createTaskInList([], {
    title: "New task",
    description: "desc",
    priority: "high",
    dueDate: "2026-12-10",
    projectId: "project-1",
  });

  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].title, "New task");
  assert.equal(tasks[0].priority, "high");
  assert.equal(tasks[0].dueDate, "2026-12-10");
  assert.equal(tasks[0].projectId, "project-1");
  assert.equal(tasks[0].status, "todo");
  assert.equal(tasks[0].completed, false);
  assert.deepEqual(tasks[0].subtasks, []);
  assert.equal(tasks[0].recurrence, "none");
  assert.equal(tasks[0].recurrenceSourceId, null);
});

test("createTaskInList stores checklist items and recurrence settings", () => {
  const tasks = createTaskInList([], {
    title: "Recurring with checklist",
    description: "",
    priority: "medium",
    dueDate: "2026-12-10",
    subtasks: [
      sampleSubtask({ id: "a", title: "First step", completed: true }),
      sampleSubtask({ id: "b", title: "  Second step  " }),
    ],
    recurrence: "weekly",
  });

  assert.deepEqual(tasks[0].subtasks, [
    { id: "a", title: "First step", completed: true },
    { id: "b", title: "Second step", completed: false },
  ]);
  assert.equal(tasks[0].recurrence, "weekly");
});

test("updateTaskInList preserves identity and updates fields", () => {
  const original = sampleTask();
  const updated = updateTaskInList([original], "task-1", {
    title: "Updated",
    description: "Notes",
    priority: "low",
    dueDate: "2026-12-12",
  })[0];

  assert.equal(updated.id, original.id);
  assert.equal(updated.createdAt, original.createdAt);
  assert.equal(updated.title, "Updated");
  assert.equal(updated.description, "Notes");
  assert.equal(updated.priority, "low");
  assert.equal(updated.dueDate, "2026-12-12");
  assert.notEqual(updated.updatedAt, original.updatedAt);
});

test("updateTaskInList preserves checklist and recurrence when they are not edited", () => {
  const original = sampleTask({
    id: "keep",
    subtasks: [sampleSubtask({ id: "s1", title: "Keep me", completed: true })],
    recurrence: "daily",
  });

  const updated = updateTaskInList([original], "keep", { title: "Renamed" })[0];

  assert.equal(updated.title, "Renamed");
  assert.deepEqual(updated.subtasks, original.subtasks);
  assert.equal(updated.recurrence, "daily");
});

test("updateTaskInList replaces checklist and recurrence only when provided", () => {
  const original = sampleTask({
    id: "edit",
    subtasks: [sampleSubtask({ id: "old", title: "Old", completed: true })],
    recurrence: "daily",
  });

  const updated = updateTaskInList([original], "edit", {
    subtasks: [
      sampleSubtask({ id: "new", title: "  New step  " }),
      { id: "bad", title: "   ", completed: false },
    ],
    recurrence: "monthly",
  })[0];

  assert.deepEqual(updated.subtasks, [{ id: "new", title: "New step", completed: false }]);
  assert.equal(updated.recurrence, "monthly");
});

test("status toggles keep completed in sync", () => {
  const todo = sampleTask({ status: "todo", completed: false });
  const done = toggleTaskInList([todo], "task-1")[0];
  assert.equal(done.status, "done");
  assert.equal(done.completed, true);

  const restored = toggleTaskInList([done], "task-1")[0];
  assert.equal(restored.status, "in_progress");
  assert.equal(restored.completed, false);

  const moved = moveTaskToStatusInList([restored], "task-1", "done")[0];
  assert.equal(moved.status, "done");
  assert.equal(moved.completed, true);
});

test("project assignment and clear do not delete tasks", () => {
  const tasks = [sampleTask({ id: "a", projectId: null }), sampleTask({ id: "b", projectId: "p1" })];
  const assigned = assignTaskToProjectInList(tasks, "a", "p1");
  assert.equal(assigned[0].projectId, "p1");
  assert.equal(assigned.length, 2);

  const cleared = clearProjectIdFromTasks(assigned, "p1");
  assert.deepEqual(cleared.map((task) => task.projectId), [null, null]);
  assert.equal(cleared.length, 2);

  const afterDelete = deleteTaskFromList(cleared, "a");
  assert.equal(afterDelete.length, 1);
});

test("projectProgress counts real task records", () => {
  const tasks = [
    sampleTask({ id: "1", projectId: "p1", completed: true, status: "done" }),
    sampleTask({ id: "2", projectId: "p1", completed: false, status: "todo" }),
    sampleTask({ id: "3", projectId: "p2", completed: false, status: "todo" }),
  ];

  assert.deepEqual(projectProgress(tasks, "p1"), { total: 2, completed: 1, pending: 1, progress: 50 });
  assert.deepEqual(projectProgress(tasks, "missing"), { total: 0, completed: 0, pending: 0, progress: 0 });
});

test("normalizeStoredTasks migrates legacy tasks safely", () => {
  const migrated = normalizeStoredTasks([
    {
      id: "legacy-1",
      title: "Legacy done",
      description: undefined,
      priority: "high",
      completed: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      dueDate: "2026-01-02",
    },
    {
      id: "legacy-2",
      title: "Legacy open",
      priority: "low",
      completed: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    { id: "bad" },
  ]);

  assert.equal(migrated.length, 2);
  assert.equal(migrated[0].status, "done");
  assert.equal(migrated[0].completed, true);
  assert.equal(migrated[0].projectId, null);
  assert.deepEqual(migrated[0].subtasks, []);
  assert.equal(migrated[0].recurrence, "none");
  assert.equal(migrated[0].recurrenceSourceId, null);
  assert.equal(migrated[1].status, "todo");
  assert.equal(migrated[1].dueDate, null);
  assert.deepEqual(migrated[1].subtasks, []);
});

test("normalizeStoredTasks sanitizes checklist entries and recurrence values", () => {
  const normalized = normalizeStoredTasks([
    {
      id: "task-1",
      title: "With checklist",
      priority: "medium",
      completed: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      subtasks: [
        { id: "s1", title: " Valid ", completed: true },
        { id: "s2", title: "   ", completed: false },
        { id: "s1", title: "Duplicate id", completed: false },
        { title: "Missing id", completed: false },
        null,
      ],
      recurrence: "yearly",
      recurrenceSourceId: 42,
    },
  ]);

  assert.deepEqual(normalized[0].subtasks, [{ id: "s1", title: "Valid", completed: true }]);
  assert.equal(normalized[0].recurrence, "none");
  assert.equal(normalized[0].recurrenceSourceId, null);
});

test("subtask progress and toggles are independent from the parent task", () => {
  const parent = sampleTask({
    id: "parent",
    subtasks: [
      sampleSubtask({ id: "s1", title: "One" }),
      sampleSubtask({ id: "s2", title: "Two" }),
    ],
  });

  const afterOne = toggleSubtaskInList([parent], "parent", "s1")[0];
  assert.equal(afterOne.subtasks[0].completed, true);
  assert.equal(afterOne.subtasks[1].completed, false);
  assert.equal(afterOne.completed, false);
  assert.equal(afterOne.status, "todo");
  assert.deepEqual(subtaskProgress(afterOne.subtasks), { completed: 1, total: 2, percent: 50 });

  const afterAll = toggleSubtaskInList([afterOne], "parent", "s2")[0];
  assert.equal(afterAll.completed, false);
  assert.equal(afterAll.status, "todo");
  assert.deepEqual(subtaskProgress(afterAll.subtasks), { completed: 2, total: 2, percent: 100 });

  const completedParent = toggleTaskInList([afterAll], "parent")[0];
  assert.equal(completedParent.completed, true);
  assert.deepEqual(
    completedParent.subtasks.map((subtask) => subtask.completed),
    [true, true],
  );
});

test("completing the parent does not silently complete outstanding checklist items", () => {
  const parent = sampleTask({
    id: "parent",
    subtasks: [
      sampleSubtask({ id: "s1", title: "Done step", completed: true }),
      sampleSubtask({ id: "s2", title: "Open step", completed: false }),
    ],
  });

  const completedParent = toggleTaskInList([parent], "parent")[0];
  assert.equal(completedParent.completed, true);
  assert.deepEqual(
    completedParent.subtasks.map((subtask) => subtask.completed),
    [true, false],
  );
});

test("deleting a parent task removes its checklist with it", () => {
  const parent = sampleTask({
    id: "parent",
    subtasks: [sampleSubtask({ id: "s1" })],
  });

  assert.deepEqual(deleteTaskFromList([parent], "parent"), []);
});

test("deleting a recurrence source clears dangling reference on later occurrences", () => {
  const source = sampleTask({ id: "source", recurrence: "daily", dueDate: "2026-01-01" });
  const next = sampleTask({
    id: "next",
    recurrence: "daily",
    dueDate: "2026-01-02",
    recurrenceSourceId: "source",
  });

  const remaining = deleteTaskFromList([source, next], "source");
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, "next");
  assert.equal(remaining[0].recurrenceSourceId, null);
  assert.equal(remaining[0].recurrence, "daily");
});

test("nextRecurrenceDateKey calculates daily, weekly and monthly dates", () => {
  assert.equal(nextRecurrenceDateKey("2026-12-31", "daily", "2026-01-01"), "2027-01-01");
  assert.equal(nextRecurrenceDateKey("2026-12-01", "weekly", "2026-01-01"), "2026-12-08");
  assert.equal(nextRecurrenceDateKey("2026-12-15", "monthly", "2026-01-01"), "2027-01-15");
  assert.equal(nextRecurrenceDateKey(null, "none", "2026-01-01"), null);
  assert.equal(nextRecurrenceDateKey(null, "daily", "2026-05-10"), "2026-05-11");
  assert.equal(nextRecurrenceDateKey("not-a-date", "weekly", "2026-05-10"), "2026-05-17");
});

test("monthly recurrence clamps to the last valid day of short months", () => {
  assert.equal(nextRecurrenceDateKey("2026-01-31", "monthly", "2026-01-01"), "2026-02-28");
  assert.equal(nextRecurrenceDateKey("2024-01-31", "monthly", "2024-01-01"), "2024-02-29");
  assert.equal(nextRecurrenceDateKey("2026-03-31", "monthly", "2026-01-01"), "2026-04-30");
  assert.equal(nextRecurrenceDateKey("2026-12-31", "monthly", "2026-01-01"), "2027-01-31");
});

test("completing a recurring task keeps history and creates the next occurrence", () => {
  const now = new Date(2026, 0, 31, 9, 0, 0);
  const source = sampleTask({
    id: "daily",
    title: "Daily review",
    description: "Check the log",
    priority: "high",
    dueDate: "2026-01-31",
    projectId: "project-1",
    recurrence: "daily",
    subtasks: [sampleSubtask({ id: "s1", title: "Open inbox", completed: true })],
  });

  const result = toggleTaskInList([source], "daily", now);
  assert.equal(result.length, 2);

  const completedOccurrence = result.find((task) => task.id === "daily");
  assert.ok(completedOccurrence);
  assert.equal(completedOccurrence.completed, true);
  assert.equal(completedOccurrence.status, "done");
  assert.equal(completedOccurrence.dueDate, "2026-01-31");

  const next = result.find((task) => task.recurrenceSourceId === "daily");
  assert.ok(next);
  assert.notEqual(next.id, "daily");
  assert.equal(next.title, "Daily review");
  assert.equal(next.description, "Check the log");
  assert.equal(next.priority, "high");
  assert.equal(next.projectId, "project-1");
  assert.equal(next.recurrence, "daily");
  assert.equal(next.recurrenceSourceId, "daily");
  assert.equal(next.dueDate, "2026-02-01");
  assert.equal(next.completed, false);
  assert.equal(next.status, "todo");
  assert.equal(next.subtasks.length, 1);
  assert.equal(next.subtasks[0].title, "Open inbox");
  assert.equal(next.subtasks[0].completed, false);
  assert.notEqual(next.subtasks[0].id, "s1");
});

test("reopening and recompleting a recurring occurrence never duplicates the next one", () => {
  const now = new Date(2026, 0, 1, 9, 0, 0);
  const source = sampleTask({ id: "weekly", dueDate: "2026-01-01", recurrence: "weekly" });

  const completed = toggleTaskInList([source], "weekly", now);
  assert.equal(completed.length, 2);

  const reopened = toggleTaskInList(completed, "weekly", now);
  assert.equal(reopened.length, 2);
  assert.equal(reopened.find((task) => task.id === "weekly")?.completed, false);

  const recompleted = toggleTaskInList(reopened, "weekly", now);
  assert.equal(recompleted.length, 2);
  assert.equal(recompleted.filter((task) => task.recurrenceSourceId === "weekly").length, 1);
});

test("moving between kanban columns creates at most one next occurrence", () => {
  const now = new Date(2026, 0, 1, 9, 0, 0);
  const source = sampleTask({ id: "kanban", dueDate: "2026-01-01", recurrence: "monthly" });

  const moved = moveTaskToStatusInList([source], "kanban", "done", now);
  assert.equal(moved.length, 2);
  assert.equal(moved.find((task) => task.recurrenceSourceId === "kanban")?.dueDate, "2026-02-01");

  const movedAgain = moveTaskToStatusInList(moved, "kanban", "done", now);
  assert.equal(movedAgain.length, 2);
});

test("non-recurring tasks keep their existing single-record behavior", () => {
  const now = new Date(2026, 0, 1, 9, 0, 0);
  const source = sampleTask({ id: "once", dueDate: "2026-01-01", recurrence: "none" });

  const completed = toggleTaskInList([source], "once", now);
  assert.equal(completed.length, 1);
  assert.equal(completed[0].completed, true);
  assert.equal(completed[0].subtasks.length, 0);
});

test("editing a recurring task keeps recurrence settings stable", () => {
  const original = sampleTask({ id: "monthly", recurrence: "monthly", dueDate: "2026-01-31" });

  const edited = updateTaskInList([original], "monthly", { title: "Updated title" })[0];
  assert.equal(edited.recurrence, "monthly");
  assert.equal(edited.dueDate, "2026-01-31");

  const retimed = updateTaskInList([edited], "monthly", { recurrence: "weekly" })[0];
  assert.equal(retimed.recurrence, "weekly");
});

test("task search includes checklist item titles", () => {
  const tasks = [
    sampleTask({ id: "a", title: "Groceries", subtasks: [sampleSubtask({ title: "Buy milk" })] }),
    sampleTask({ id: "b", title: "Work" }),
  ];

  assert.deepEqual(filterTasks(tasks, "all", "milk").map((task) => task.id), ["a"]);
});
