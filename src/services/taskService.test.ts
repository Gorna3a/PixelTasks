import test from "node:test";
import assert from "node:assert/strict";
import {
  assignTaskToProjectInList,
  clearProjectIdFromTasks,
  createTaskInList,
  deleteTaskFromList,
  moveTaskToStatusInList,
  normalizeStoredTasks,
  projectProgress,
  toggleTaskInList,
  updateTaskInList,
} from "./taskService.ts";
import type { Task } from "../types/task.ts";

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
  assert.equal(migrated[1].status, "todo");
  assert.equal(migrated[1].dueDate, null);
});
