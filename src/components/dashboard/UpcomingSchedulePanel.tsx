import { ArrowUpRight, CalendarDays } from "lucide-react";
import {
  RECURRENCE_LABELS,
  formatDueLabel,
  PRIORITY_LABELS,
  subtaskProgress,
  taskPriorityTone,
} from "../../services/taskService";
import { overdueTasks, tasksForDate, upcomingTasks } from "../../services/calendarService";
import { todayKey } from "../../services/dateUtils";
import type { Project, Task } from "../../types";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Panel } from "../ui/Panel";
import { SectionHeading } from "../ui/SectionHeading";

interface UpcomingSchedulePanelProps {
  tasks: Task[];
  projects: Project[];
  onOpenCalendar: () => void;
}

export function UpcomingSchedulePanel({ tasks, projects, onOpenCalendar }: UpcomingSchedulePanelProps) {
  const today = todayKey();
  const projectNameById = new Map(projects.map((project) => [project.id, project.name]));
  const todayTasks = tasksForDate(tasks, today).filter((task) => !task.completed).slice(0, 3);
  const overdue = overdueTasks(tasks, 2);
  const upcoming = upcomingTasks(tasks, 4).filter((task) => task.dueDate !== today).slice(0, 3);
  const items = [
    ...overdue.map((task) => ({ task, label: "Overdue" })),
    ...todayTasks.map((task) => ({ task, label: "Today" })),
    ...upcoming.map((task) => ({ task, label: "Upcoming" })),
  ].slice(0, 4);

  return (
    <Panel className="overflow-hidden">
      <SectionHeading
        kicker="Schedule // calendar"
        title="Upcoming"
        action={
          <Button variant="quiet" onClick={onOpenCalendar} className="shrink-0 py-1.5 text-[9px] sm:text-[10px]">
            View calendar
            <ArrowUpRight size={14} aria-hidden="true" />
          </Button>
        }
      />

      {items.length > 0 ? (
        <ul>
          {items.map(({ task, label }) => {
            const checklist = subtaskProgress(task.subtasks);

            return (
              <li key={`${label}-${task.id}`} className="border-t-[3px] border-line first:border-t-0">
                <div className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <p className="truncate font-display text-[11px] uppercase leading-tight">{task.title}</p>
                    <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                      {label} // {formatDueLabel(task)} // {task.projectId ? projectNameById.get(task.projectId) ?? "Project" : "Standalone"}
                      {checklist.total > 0 ? ` // Checklist ${checklist.completed}/${checklist.total}` : ""}
                      {task.recurrence !== "none" ? ` // ${RECURRENCE_LABELS[task.recurrence]}` : ""}
                    </p>
                  </div>
                  <Badge tone={taskPriorityTone(task.priority)}>{PRIORITY_LABELS[task.priority]}</Badge>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="px-4 py-8 text-center sm:px-5">
          <CalendarDays size={18} className="mx-auto text-muted" aria-hidden="true" />
          <p className="mt-3 font-display text-[11px] uppercase leading-tight text-muted">No scheduled deadlines</p>
          <p className="mt-2 text-[11px] text-muted">Set a due date to see it here.</p>
        </div>
      )}
    </Panel>
  );
}
