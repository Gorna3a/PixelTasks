import { ArrowUpRight } from "lucide-react";
import {
  PRIORITY_LABELS,
  RECURRENCE_LABELS,
  formatDueLabel,
  subtaskProgress,
  taskPriorityTone,
} from "../../services/taskService";
import type { Task } from "../../types";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Panel } from "../ui/Panel";
import { SectionHeading } from "../ui/SectionHeading";

interface TaskPanelProps {
  tasks: Task[];
  onOpenTasks: () => void;
}

export function TaskPanel({ tasks, onOpenTasks }: TaskPanelProps) {
  const activeTasks = tasks
    .filter((task) => !task.completed)
    .sort((a, b) => (a.dueDate ?? "9999-99-99").localeCompare(b.dueDate ?? "9999-99-99"));
  const shownTasks = activeTasks.slice(0, 4);

  return (
    <Panel className="overflow-hidden" aria-labelledby="today-queue-heading">
      <SectionHeading
        id="today-queue-heading"
        kicker="Task feed // live"
        title="Today's queue"
        action={
          <Button
            variant="quiet"
            onClick={onOpenTasks}
            className="shrink-0 py-1.5 text-[9px] sm:text-[10px]"
          >
            All tasks
            <ArrowUpRight size={14} aria-hidden="true" />
          </Button>
        }
      />

      {shownTasks.length > 0 ? (
        <ul>
          {shownTasks.map((task, index) => {
            const checklist = subtaskProgress(task.subtasks);

            return (
              <li key={task.id} className="border-t-[3px] border-line first:border-t-0">
                <article className="pixel-hover-row flex items-start gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
                  <span
                    aria-hidden="true"
                    className="hidden h-8 w-8 shrink-0 items-center justify-center border-[3px] border-line bg-page font-display text-[10px] leading-none text-muted sm:flex"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                      <h3 className="text-[12px] font-semibold leading-snug sm:text-[13px]">
                        {task.title}
                      </h3>
                      <Badge tone={taskPriorityTone(task.priority)}>{PRIORITY_LABELS[task.priority] ?? task.priority}</Badge>
                      {task.recurrence !== "none" ? <Badge tone="surface">{RECURRENCE_LABELS[task.recurrence]}</Badge> : null}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[9px] uppercase leading-relaxed tracking-[0.03em] text-muted sm:text-[10px]">
                      <span>{task.dueDate ? formatDueLabel(task) : "No due date"}</span>
                      {checklist.total > 0 ? (
                        <span>Checklist {checklist.completed}/{checklist.total}</span>
                      ) : null}
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="px-4 py-8 text-center sm:px-5">
          <p className="font-display text-[13px] uppercase leading-tight text-muted">
            No active tasks // queue is clear
          </p>
          <p className="mt-2 text-[11px] text-muted">Add a task from My Tasks to fill the queue.</p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t-[3px] border-line bg-surface-2 px-4 py-2.5 font-display text-[8px] uppercase tracking-[0.08em] text-muted sm:px-5">
        <span>Showing {shownTasks.length} of {activeTasks.length} active tasks</span>
        <span>Task actions // local</span>
      </div>
    </Panel>
  );
}
