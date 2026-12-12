export type CalendarView = "month" | "week" | "day";

export type CalendarStatusFilter = "all" | "active" | "completed";

export type CalendarPriorityFilter = "all" | "high" | "medium" | "low";

export interface CalendarFilters {
  status: CalendarStatusFilter;
  priority: CalendarPriorityFilter;
  projectId: "all" | "standalone" | string;
  tagIds: string[];
}
