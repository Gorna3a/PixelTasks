import type { ProjectPreview, TaskPreview, TaskStat } from "../types";

// Stage 1 shell preview only. These values are not user data and are not persisted.
export const previewStats: TaskStat[] = [
  { id: "total", label: "Total tasks", value: 12, note: "ALL TIME", tone: "accent" },
  { id: "active", label: "In progress", value: 4, note: "THIS WEEK", tone: "orange" },
  { id: "done", label: "Completed", value: 8, note: "67% DONE", tone: "yellow" },
];

export const previewTasks: TaskPreview[] = [
  {
    id: "task-01",
    title: "Finalize PixelCode theme tokens",
    project: "Design System",
    dueLabel: "Today / 14:00",
    priority: "high",
    progress: "in-progress",
  },
  {
    id: "task-02",
    title: "Wire the local storage adapter",
    project: "PixelTasks",
    dueLabel: "Tomorrow",
    priority: "medium",
    progress: "next-up",
  },
  {
    id: "task-03",
    title: "Prototype the Android bottom nav",
    project: "Mobile Shell",
    dueLabel: "Dec 08",
    priority: "medium",
    progress: "queued",
  },
  {
    id: "task-04",
    title: "Sketch calendar view states",
    project: "Planning",
    dueLabel: "Dec 10",
    priority: "low",
    progress: "queued",
  },
];

export const previewProjects: ProjectPreview[] = [
  { id: "project-01", name: "PixelTasks", completedTasks: 8, totalTasks: 12, tone: "accent" },
  { id: "project-02", name: "Brand Refresh", completedTasks: 3, totalTasks: 7, tone: "orange" },
  { id: "project-03", name: "Personal Quests", completedTasks: 2, totalTasks: 9, tone: "yellow" },
];
