import type { Task } from "../types/index.ts";
import type { CalendarFilters } from "../types/calendar.ts";
import { compareDateKeys, isDateKey, isPastDateKey, isWithinNextDays, todayKey } from "./dateUtils.ts";
import { taskMatchesTags } from "./tagService.ts";

export function taskDateKey(task: Task): string | null {
  return isDateKey(task.dueDate) ? task.dueDate : null;
}

export function filterCalendarTasks(tasks: Task[], filters: CalendarFilters): Task[] {
  return tasks.filter((task) => {
    if (filters.status === "active" && task.completed) return false;
    if (filters.status === "completed" && !task.completed) return false;
    if (filters.priority !== "all" && task.priority !== filters.priority) return false;
    if (filters.projectId === "standalone" && task.projectId != null) return false;
    if (filters.projectId !== "all" && filters.projectId !== "standalone" && task.projectId !== filters.projectId) {
      return false;
    }
    if (!taskMatchesTags(task, filters.tagIds)) {
      return false;
    }
    return true;
  });
}

export function tasksForDate(tasks: Task[], dateKey: string): Task[] {
  return tasks
    .filter((task) => taskDateKey(task) === dateKey)
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const priorityOrder = { high: 0, medium: 1, low: 2 } as const;
      return priorityOrder[a.priority] - priorityOrder[b.priority] || a.title.localeCompare(b.title);
    });
}

export function groupTasksByDate(tasks: Task[]): Map<string, Task[]> {
  const map = new Map<string, Task[]>();
  for (const task of tasks) {
    const key = taskDateKey(task);
    if (!key) continue;
    const existing = map.get(key) ?? [];
    existing.push(task);
    map.set(key, existing);
  }
  for (const [key, list] of map) {
    map.set(
      key,
      [...list].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.title.localeCompare(b.title);
      }),
    );
  }
  return map;
}

export function upcomingTasks(tasks: Task[], limit = 5): Task[] {
  const today = todayKey();
  return tasks
    .filter((task) => {
      const key = taskDateKey(task);
      return key !== null && !task.completed && compareDateKeys(key, today) >= 0;
    })
    .sort((a, b) => compareDateKeys(taskDateKey(a)!, taskDateKey(b)!) || a.title.localeCompare(b.title))
    .slice(0, limit);
}

export function overdueTasks(tasks: Task[], limit = 5): Task[] {
  const today = todayKey();
  return tasks
    .filter((task) => {
      const key = taskDateKey(task);
      return key !== null && !task.completed && isPastDateKey(key, today);
    })
    .sort((a, b) => compareDateKeys(taskDateKey(a)!, taskDateKey(b)!) || a.title.localeCompare(b.title))
    .slice(0, limit);
}

export function dueSoonTasks(tasks: Task[], limit = 5): Task[] {
  const today = todayKey();
  return tasks
    .filter((task) => {
      const key = taskDateKey(task);
      return key !== null && !task.completed && !isPastDateKey(key, today) && isWithinNextDays(key, 7, today);
    })
    .sort((a, b) => compareDateKeys(taskDateKey(a)!, taskDateKey(b)!) || a.title.localeCompare(b.title))
    .slice(0, limit);
}
