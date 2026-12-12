import test from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  addMonthsClamped,
  formatDateKey,
  getMonthGrid,
  getWeekDays,
  isDateKey,
  parseDateKey,
  startOfWeek,
  toDateKey,
} from "./dateUtils.ts";

test("isDateKey validates calendar dates", () => {
  assert.equal(isDateKey("2026-12-05"), true);
  assert.equal(isDateKey("2026-02-29"), false);
  assert.equal(isDateKey("2024-02-29"), true);
  assert.equal(isDateKey("2026-13-01"), false);
  assert.equal(isDateKey("not-a-date"), false);
});

test("parseDateKey and toDateKey round trip without timezone shift", () => {
  const parsed = parseDateKey("2026-12-01");
  assert.ok(parsed);
  assert.equal(toDateKey(parsed), "2026-12-01");
  assert.equal(formatDateKey("2026-12-01", { month: "short", day: "2-digit", year: "numeric" }), "Dec 01, 2026");
});

test("addDays crosses month and year boundaries", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2024-03-01", -1), "2024-02-29");
});

test("addMonthsClamped keeps the day and clamps short months", () => {
  assert.equal(addMonthsClamped("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonthsClamped("2024-01-31", 1), "2024-02-29");
  assert.equal(addMonthsClamped("2026-12-31", 1), "2027-01-31");
  assert.equal(addMonthsClamped("2026-03-31", 1), "2026-04-30");
  assert.equal(addMonthsClamped("2026-12-15", 2), "2027-02-15");
});

test("addMonthsClamped restores an explicit preferred day", () => {
  assert.equal(addMonthsClamped("2026-02-28", 1, 31), "2026-03-31");
  assert.equal(addMonthsClamped("2024-02-29", 1, 31), "2024-03-31");
  assert.equal(addMonthsClamped("2026-04-30", 1, 31), "2026-05-31");
  assert.equal(addMonthsClamped("2026-01-31", 1, 31), "2026-02-28");
  assert.equal(addMonthsClamped("2026-01-15", 1, 31), "2026-02-28");
});

test("week helpers return stable Sunday-start weeks", () => {
  assert.equal(startOfWeek("2026-12-05"), "2026-11-29");
  assert.deepEqual(getWeekDays("2026-12-05"), [
    "2026-11-29",
    "2026-11-30",
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
    "2026-12-04",
    "2026-12-05",
  ]);
});

test("month grid includes boundary days and full weeks", () => {
  const grid = getMonthGrid(2026, 11).map(toDateKey);
  assert.equal(grid[0], "2026-11-29");
  assert.equal(grid[grid.length - 1], "2027-01-02");
  assert.equal(grid.length % 7, 0);
  assert.ok(grid.includes("2026-12-01"));
  assert.ok(grid.includes("2026-12-31"));
});
