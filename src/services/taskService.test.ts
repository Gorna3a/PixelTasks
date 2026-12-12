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
  removeTagFromTasksInList,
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
    recurrenceAnchorDay: null,
    recurrenceSourceId: null,
    tagIds: [],
    reminder: null,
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
  assert.equal(tasks[0].recurrenceAnchorDay, null);
  assert.equal(tasks[0].recurrenceSourceId, null);
  assert.deepEqual(tasks[0].tagIds, []);
  assert.equal(tasks[0].reminder, null);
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
  assert.equal(tasks[0].recurrenceAnchorDay, null);
});

test("createTaskInList stores the monthly anchor day from the due date", () => {
  const tasks = createTaskInList([], {
    title: "Monthly close",
    description: "",
    priority: "medium",
    dueDate: "2026-01-31",
    recurrence: "monthly",
  });

  assert.equal(tasks[0].recurrence, "monthly");
  assert.equal(tasks[0].recurrenceAnchorDay, 31);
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
  assert.equal(migrated[0].recurrenceAnchorDay, null);
  assert.equal(migrated[0].recurrenceSourceId, null);
  assert.equal(migrated[1].status, "todo");
  assert.equal(migrated[1].dueDate, null);
  assert.deepEqual(migrated[1].subtasks, []);
  assert.equal(migrated[1].recurrenceAnchorDay, null);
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
      recurrenceAnchorDay: 31,
      recurrenceSourceId: 42,
    },
  ]);

  assert.deepEqual(normalized[0].subtasks, [{ id: "s1", title: "Valid", completed: true }]);
  assert.equal(normalized[0].recurrence, "none");
  assert.equal(normalized[0].recurrenceAnchorDay, null);
  assert.equal(normalized[0].recurrenceSourceId, null);
});

test("normalizeStoredTasks preserves a valid monthly anchor and drops invalid ones", () => {
  const base = {
    title: "Monthly",
    priority: "medium",
    completed: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    dueDate: "2026-01-31",
    recurrence: "monthly",
  };

  const normalized = normalizeStoredTasks([
    { ...base, id: "valid", recurrenceAnchorDay: 31 },
    { ...base, id: "invalid", recurrenceAnchorDay: 99 },
    { ...base, id: "missing" },
  ]);

  assert.deepEqual(
    normalized.map((task) => task.recurrenceAnchorDay),
    [31, null, null],
  );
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
  assert.equal(nextRecurrenceDateKey("2026-12-15", "monthly", "2026-01-01", 15), "2027-01-15");
  assert.equal(nextRecurrenceDateKey(null, "none", "2026-01-01"), null);
  assert.equal(nextRecurrenceDateKey(null, "daily", "2026-05-10"), "2026-05-11");
  assert.equal(nextRecurrenceDateKey("not-a-date", "weekly", "2026-05-10"), "2026-05-17");
});

test("monthly recurrence clamps to the last valid day of short months", () => {
  assert.equal(nextRecurrenceDateKey("2026-01-31", "monthly", "2026-01-01", 31), "2026-02-28");
  assert.equal(nextRecurrenceDateKey("2026-02-28", "monthly", "2026-01-01", 31), "2026-03-31");
  assert.equal(nextRecurrenceDateKey("2026-03-31", "monthly", "2026-01-01", 31), "2026-04-30");
  assert.equal(nextRecurrenceDateKey("2024-01-31", "monthly", "2024-01-01", 31), "2024-02-29");
  assert.equal(nextRecurrenceDateKey("2024-02-29", "monthly", "2024-01-01", 31), "2024-03-31");
  assert.equal(nextRecurrenceDateKey("2026-12-31", "monthly", "2026-01-01", 31), "2027-01-31");
});

test("monthly recurrence restores the anchor after short months", () => {
  let tasks = [
    sampleTask({
      id: "january",
      dueDate: "2026-01-31",
      recurrence: "monthly",
      recurrenceAnchorDay: 31,
    }),
  ];

  tasks = toggleTaskInList(tasks, "january", new Date(2026, 0, 31, 9, 0, 0));
  const february = tasks.find((task) => task.recurrenceSourceId === "january");
  assert.ok(february);
  assert.equal(february.dueDate, "2026-02-28");
  assert.equal(february.recurrenceAnchorDay, 31);

  tasks = toggleTaskInList(tasks, february.id, new Date(2026, 1, 28, 9, 0, 0));
  const march = tasks.find((task) => task.recurrenceSourceId === february.id);
  assert.ok(march);
  assert.equal(march.dueDate, "2026-03-31");
  assert.equal(march.recurrenceAnchorDay, 31);

  tasks = toggleTaskInList(tasks, march.id, new Date(2026, 2, 31, 9, 0, 0));
  const april = tasks.find((task) => task.recurrenceSourceId === march.id);
  assert.ok(april);
  assert.equal(april.dueDate, "2026-04-30");
  assert.equal(april.recurrenceAnchorDay, 31);

  tasks = toggleTaskInList(tasks, april.id, new Date(2026, 3, 30, 9, 0, 0));
  const may = tasks.find((task) => task.recurrenceSourceId === april.id);
  assert.ok(may);
  assert.equal(may.dueDate, "2026-05-31");
});

test("monthly recurrence restores the anchor across leap years", () => {
  let tasks = [
    sampleTask({
      id: "leap-january",
      dueDate: "2024-01-31",
      recurrence: "monthly",
      recurrenceAnchorDay: 31,
    }),
  ];

  tasks = toggleTaskInList(tasks, "leap-january", new Date(2024, 0, 31, 9, 0, 0));
  const february = tasks.find((task) => task.recurrenceSourceId === "leap-january");
  assert.ok(february);
  assert.equal(february.dueDate, "2024-02-29");
  assert.equal(february.recurrenceAnchorDay, 31);

  tasks = toggleTaskInList(tasks, february.id, new Date(2024, 1, 29, 9, 0, 0));
  const march = tasks.find((task) => task.recurrenceSourceId === february.id);
  assert.ok(march);
  assert.equal(march.dueDate, "2024-03-31");
});

test("consecutive completions create exactly one successor each time", () => {
  let tasks = [
    sampleTask({ id: "occurrence-1", dueDate: "2026-01-10", recurrence: "weekly" }),
  ];
  let currentId = "occurrence-1";

  for (let index = 2; index <= 4; index += 1) {
    const before = tasks.length;
    tasks = toggleTaskInList(tasks, currentId, new Date(2026, 0, 9 + index, 9, 0, 0));
    assert.equal(tasks.length, before + 1);

    const next = tasks.find((task) => task.recurrenceSourceId === currentId);
    assert.ok(next);
    assert.notEqual(next.id, currentId);
    assert.equal(next.completed, false);
    assert.equal(next.status, "todo");
    currentId = next.id;
  }

  assert.equal(tasks.length, 4);
  assert.equal(tasks.filter((task) => task.completed).length, 3);
  assert.equal(tasks.filter((task) => !task.completed).length, 1);
  assert.deepEqual(
    tasks.map((task) => task.dueDate).sort(),
    ["2026-01-10", "2026-01-17", "2026-01-24", "2026-01-31"],
  );
});

test("monthly anchor survives storage normalization between occurrences", () => {
  const [created] = createTaskInList([], {
    title: "Monthly persistence",
    description: "",
    priority: "medium",
    dueDate: "2026-01-31",
    recurrence: "monthly",
  });

  const completed = toggleTaskInList([created], created.id, new Date(2026, 0, 31, 9, 0, 0));
  const reloaded = normalizeStoredTasks(JSON.parse(JSON.stringify(completed)) as unknown);
  const february = reloaded.find((task) => task.recurrenceSourceId === created.id);
  assert.ok(february);
  assert.equal(february.dueDate, "2026-02-28");
  assert.equal(february.recurrenceAnchorDay, 31);

  const afterFebruary = toggleTaskInList(reloaded, february.id, new Date(2026, 1, 28, 9, 0, 0));
  const march = afterFebruary.find((task) => task.recurrenceSourceId === february.id);
  assert.ok(march);
  assert.equal(march.dueDate, "2026-03-31");
  assert.equal(march.recurrenceAnchorDay, 31);
});

test("legacy monthly tasks without an anchor infer it safely on completion", () => {
  const legacy = sampleTask({
    id: "legacy-monthly",
    dueDate: "2026-01-31",
    recurrence: "monthly",
    recurrenceAnchorDay: null,
  });

  const completed = toggleTaskInList([legacy], "legacy-monthly", new Date(2026, 0, 31, 9, 0, 0));
  const next = completed.find((task) => task.recurrenceSourceId === "legacy-monthly");
  assert.ok(next);
  assert.equal(next.dueDate, "2026-02-28");
  assert.equal(next.recurrenceAnchorDay, 31);

  const afterNext = toggleTaskInList(completed, next.id, new Date(2026, 1, 28, 9, 0, 0));
  assert.equal(
    afterNext.find((task) => task.recurrenceSourceId === next.id)?.dueDate,
    "2026-03-31",
  );
});

test("legacy tasks with an already-clamped date use that date as the safe anchor", () => {
  const legacy = sampleTask({
    id: "drifted",
    dueDate: "2026-02-28",
    recurrence: "monthly",
    recurrenceAnchorDay: null,
  });

  const completed = toggleTaskInList([legacy], "drifted", new Date(2026, 1, 28, 9, 0, 0));
  const next = completed.find((task) => task.recurrenceSourceId === "drifted");
  assert.ok(next);
  assert.equal(next.dueDate, "2026-03-28");
  assert.equal(next.recurrenceAnchorDay, 28);
});

test("legacy monthly successors recover the anchor from their source occurrence", () => {
  const source = sampleTask({
    id: "legacy-source",
    dueDate: "2026-01-31",
    recurrence: "monthly",
    recurrenceAnchorDay: null,
    completed: true,
    status: "done",
  });
  const successor = sampleTask({
    id: "legacy-successor",
    dueDate: "2026-02-28",
    recurrence: "monthly",
    recurrenceAnchorDay: null,
    recurrenceSourceId: "legacy-source",
  });

  const completed = toggleTaskInList(
    [source, successor],
    "legacy-successor",
    new Date(2026, 1, 28, 9, 0, 0),
  );
  const next = completed.find((task) => task.recurrenceSourceId === "legacy-successor");
  assert.ok(next);
  assert.equal(next.dueDate, "2026-03-31");
  assert.equal(next.recurrenceAnchorDay, 31);
  assert.equal(
    completed.find((task) => task.id === "legacy-successor")?.recurrenceAnchorDay,
    31,
  );
});

test("legacy successors with an edited due date keep the edited day", () => {
  const source = sampleTask({
    id: "edited-source",
    dueDate: "2026-01-31",
    recurrence: "monthly",
    recurrenceAnchorDay: null,
    completed: true,
    status: "done",
  });
  const successor = sampleTask({
    id: "edited-successor",
    dueDate: "2026-02-15",
    recurrence: "monthly",
    recurrenceAnchorDay: null,
    recurrenceSourceId: "edited-source",
  });

  const completed = toggleTaskInList(
    [source, successor],
    "edited-successor",
    new Date(2026, 1, 15, 9, 0, 0),
  );
  const next = completed.find((task) => task.recurrenceSourceId === "edited-successor");
  assert.ok(next);
  assert.equal(next.dueDate, "2026-03-15");
  assert.equal(next.recurrenceAnchorDay, 15);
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
  const now = new Date(2026, 0, 31, 9, 0, 0);
  const source = sampleTask({
    id: "kanban",
    dueDate: "2026-01-31",
    recurrence: "monthly",
    recurrenceAnchorDay: 31,
  });

  const moved = moveTaskToStatusInList([source], "kanban", "done", now);
  assert.equal(moved.length, 2);
  const february = moved.find((task) => task.recurrenceSourceId === "kanban");
  assert.ok(february);
  assert.equal(february.dueDate, "2026-02-28");
  assert.equal(february.recurrenceAnchorDay, 31);

  const movedAgain = moveTaskToStatusInList(moved, "kanban", "done", now);
  assert.equal(movedAgain.length, 2);

  const movedNext = moveTaskToStatusInList(moved, february.id, "done", now);
  assert.equal(movedNext.length, 3);
  const march = movedNext.find((task) => task.recurrenceSourceId === february.id);
  assert.ok(march);
  assert.equal(march.dueDate, "2026-03-31");
});

test("reopening and recompleting a monthly occurrence keeps its anchor and does not duplicate", () => {
  const now = new Date(2026, 1, 28, 9, 0, 0);
  const february = sampleTask({
    id: "february",
    dueDate: "2026-02-28",
    recurrence: "monthly",
    recurrenceAnchorDay: 31,
  });

  const completed = toggleTaskInList([february], "february", now);
  assert.equal(completed.length, 2);

  const reopened = toggleTaskInList(completed, "february", now);
  assert.equal(reopened.length, 2);
  assert.equal(reopened.find((task) => task.id === "february")?.completed, false);

  const recompleted = toggleTaskInList(reopened, "february", now);
  assert.equal(recompleted.length, 2);
  assert.equal(recompleted.filter((task) => task.recurrenceSourceId === "february").length, 1);
  assert.equal(
    recompleted.find((task) => task.recurrenceSourceId === "february")?.dueDate,
    "2026-03-31",
  );
});

test("non-recurring tasks keep their existing single-record behavior", () => {
  const now = new Date(2026, 0, 1, 9, 0, 0);
  const source = sampleTask({ id: "once", dueDate: "2026-01-01", recurrence: "none" });

  const completed = toggleTaskInList([source], "once", now);
  assert.equal(completed.length, 1);
  assert.equal(completed[0].completed, true);
  assert.equal(completed[0].subtasks.length, 0);
});

test("editing a recurring task keeps recurrence settings and anchor stable", () => {
  const original = sampleTask({
    id: "monthly",
    recurrence: "monthly",
    dueDate: "2026-02-28",
    recurrenceAnchorDay: 31,
  });

  const edited = updateTaskInList([original], "monthly", {
    title: "Updated title",
    recurrence: "monthly",
  })[0];
  assert.equal(edited.recurrence, "monthly");
  assert.equal(edited.dueDate, "2026-02-28");
  assert.equal(edited.recurrenceAnchorDay, 31);
  assert.equal(edited.id, original.id);

  const next = toggleTaskInList([edited], "monthly", new Date(2026, 1, 28, 9, 0, 0)).find(
    (task) => task.recurrenceSourceId === "monthly",
  );
  assert.equal(next?.dueDate, "2026-03-31");

  const retimed = updateTaskInList([edited], "monthly", { recurrence: "weekly" })[0];
  assert.equal(retimed.recurrence, "weekly");
  assert.equal(retimed.recurrenceAnchorDay, null);
});


test("task creation and normalization preserve tags and reminders", () => {
  const tasks = createTaskInList([], {
    title: "Tagged",
    description: "",
    priority: "medium",
    dueDate: "2026-12-10",
    tagIds: ["t1", "t1", " t2 ", ""],
    reminder: { time: "09:30", daysBefore: 1 },
  });

  assert.deepEqual(tasks[0].tagIds, ["t1", "t2"]);
  assert.deepEqual(tasks[0].reminder, { time: "09:30", daysBefore: 1 });

  const normalized = normalizeStoredTasks([
    {
      ...tasks[0],
      tagIds: ["t2", 123, "t2"],
      reminder: { time: "bad", daysBefore: 1 },
    },
  ]);
  assert.deepEqual(normalized[0].tagIds, ["t2"]);
  assert.equal(normalized[0].reminder, null);

  const legacy = normalizeStoredTasks([
    {
      id: "legacy-no-tags",
      title: "Legacy",
      priority: "low",
      completed: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      dueDate: null,
      status: "todo",
    },
  ]);
  assert.deepEqual(legacy[0].tagIds, []);
  assert.equal(legacy[0].reminder, null);
});

test("reminders are cleared when due date is removed and preserved on recurrence", () => {
  const tasks = createTaskInList([], {
    title: "Reminder",
    description: "",
    priority: "medium",
    dueDate: "2026-12-10",
    recurrence: "daily",
    reminder: { time: "08:00", daysBefore: 0 },
  });

  const cleared = updateTaskInList(tasks, tasks[0].id, { dueDate: null });
  assert.equal(cleared[0].reminder, null);

  const completed = toggleTaskInList(tasks, tasks[0].id, new Date(2026, 11, 10, 9, 0, 0));
  const next = completed.find((task) => task.recurrenceSourceId === tasks[0].id);
  assert.ok(next);
  assert.deepEqual(next.reminder, { time: "08:00", daysBefore: 0 });
  assert.deepEqual(next.tagIds, []);
});

test("tag filters and tag removal keep tasks intact", () => {
  const tagged = sampleTask({ id: "a", tagIds: ["work", "home"] });
  const other = sampleTask({ id: "b", tagIds: ["errands"] });
  const none = sampleTask({ id: "c", tagIds: [] });

  assert.deepEqual(filterTasks([tagged, other, none], "all", "", ["work"]).map((t) => t.id), ["a"]);
  assert.deepEqual(filterTasks([tagged, other, none], "all", "", ["work", "errands"]).map((t) => t.id), ["a", "b"]);

  const removed = removeTagFromTasksInList([tagged, other], "work");
  assert.deepEqual(removed.find((t) => t.id === "a")?.tagIds, ["home"]);
  assert.deepEqual(removed.find((t) => t.id === "b")?.tagIds, ["errands"]);
  assert.equal(removed.length, 2);
});

test("task search includes checklist item titles", () => {
  const tasks = [
    sampleTask({ id: "a", title: "Groceries", subtasks: [sampleSubtask({ title: "Buy milk" })] }),
    sampleTask({ id: "b", title: "Work" }),
  ];

  assert.deepEqual(filterTasks(tasks, "all", "milk").map((task) => task.id), ["a"]);
});
