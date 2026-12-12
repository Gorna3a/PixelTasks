import { useState } from "react";
import { Bell, Check, Pencil, Trash2 } from "lucide-react";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { IconButton } from "../ui/IconButton";
import { Panel } from "../ui/Panel";
import { PixelProgress } from "../ui/PixelProgress";
import { TaskTagList } from "../tags/TaskTagList";
import { formatReminderLabel } from "../../services/reminderService";
import {
  PRIORITY_LABELS,
  RECURRENCE_LABELS,
  formatDueLabel,
  formatTaskTimestamp,
  subtaskProgress,
  taskPriorityTone,
} from "../../services/taskService";
import { cn } from "../../lib/cn";
import type { Tag, Task } from "../../types";

interface TaskCardProps {
  task: Task;
  onToggleComplete: (taskId: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onToggleSubtask?: (taskId: string, subtaskId: string) => void;
  projectName?: string | null;
  tags?: Tag[];
}

export function TaskCard({
  task,
  onToggleComplete,
  onEdit,
  onDelete,
  onToggleSubtask,
  projectName = null,
  tags = [],
}: TaskCardProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const isCompleted = task.completed;
  const checklist = subtaskProgress(task.subtasks);

  return (
    <Panel tone="surface" elevation="flat" className="overflow-hidden">
      <div className="flex items-start gap-3 p-4 sm:p-5">
        <button
          type="button"
          onClick={() => onToggleComplete(task.id)}
          aria-pressed={isCompleted}
          aria-label={isCompleted ? `Mark "${task.title}" as active` : `Mark "${task.title}" as completed`}
          className={cn(
            "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border-[3px] border-line bg-page transition-colors duration-100 hover:bg-accent",
            isCompleted && "border-line bg-accent",
          )}
        >
          {isCompleted ? <Check size={14} className="text-ink" aria-hidden="true" /> : <span className="h-3 w-3 border border-line" aria-hidden="true" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={cn("font-display text-[13px] uppercase leading-tight", isCompleted && "line-through text-muted")}>
              {task.title}
            </h3>
            <Badge tone={taskPriorityTone(task.priority)}>{PRIORITY_LABELS[task.priority] ?? task.priority}</Badge>
            {task.recurrence !== "none" ? <Badge tone="surface">{RECURRENCE_LABELS[task.recurrence]}</Badge> : null}
            {isCompleted ? <Badge tone="accent">Done</Badge> : null}
          </div>

          {task.description ? (
            <p className="mt-1 text-[11px] leading-relaxed text-muted">{task.description}</p>
          ) : null}

          {projectName ? (
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
              Project: {projectName}
            </p>
          ) : (
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <Badge tone="outline">Standalone</Badge>
            </div>
          )}

          <TaskTagList tagIds={task.tagIds} tags={tags} className="mt-2" />

          {checklist.total > 0 ? (
            <div className="mt-2.5 border-[3px] border-line bg-page">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-[2px] border-line bg-surface-2 px-2.5 py-1.5">
                <span className="font-display text-[8px] uppercase tracking-[0.08em] text-muted">Checklist</span>
                <span className="font-mono text-[9px] uppercase tracking-[0.04em]">
                  {checklist.completed}/{checklist.total} // {checklist.percent}%
                </span>
              </div>
              <div className="px-2.5 py-2">
                <PixelProgress
                  value={checklist.percent}
                  label={`Checklist progress for ${task.title}`}
                />
                <ul className="mt-2 space-y-1.5">
                  {task.subtasks.map((subtask, index) => (
                    <li key={subtask.id}>
                      <button
                        type="button"
                        onClick={() => onToggleSubtask?.(task.id, subtask.id)}
                        aria-pressed={subtask.completed}
                        aria-label={
                          subtask.completed
                            ? `Mark "${subtask.title}" as incomplete`
                            : `Mark "${subtask.title}" as complete`
                        }
                        className="flex w-full items-start gap-2 text-left"
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border-2 border-line bg-page",
                            subtask.completed && "bg-accent",
                          )}
                        >
                          {subtask.completed ? <Check size={10} aria-hidden="true" /> : null}
                        </span>
                        <span
                          className={cn(
                            "min-w-0 flex-1 break-words font-mono text-[10px] uppercase leading-relaxed tracking-[0.02em]",
                            subtask.completed && "text-muted line-through",
                          )}
                        >
                          {subtask.title}
                        </span>
                        <span className="sr-only">Checklist item {index + 1}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}

          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[9px] uppercase leading-relaxed tracking-[0.03em] text-muted">
            <span>Due {formatDueLabel(task)}</span>
            {task.reminder ? (
              <>
                <span aria-hidden="true" className="h-2.5 w-px bg-line/40" />
                <span className="inline-flex items-center gap-1">
                  <Bell size={9} aria-hidden="true" />
                  Reminder {formatReminderLabel(task.reminder)}
                </span>
              </>
            ) : null}
            <span aria-hidden="true" className="h-2.5 w-px bg-line/40" />
            <span>Updated {formatTaskTimestamp(task.updatedAt)}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <IconButton label={`Edit task ${task.title}`} onClick={() => onEdit(task)}>
            <Pencil size={15} aria-hidden="true" />
          </IconButton>
          <IconButton label={`Delete task ${task.title}`} onClick={() => setConfirmingDelete(true)}>
            <Trash2 size={15} aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      {confirmingDelete ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t-[3px] border-line bg-surface-2 px-4 py-2.5 sm:px-5">
          <span className="font-display text-[9px] uppercase tracking-[0.08em] text-muted">Delete task?</span>
          <div className="flex gap-2">
            <Button variant="quiet" className="px-2 text-[9px]" onClick={() => setConfirmingDelete(false)}>
              Cancel
            </Button>
            <Button variant="primary" className="px-2 text-[9px]" onClick={() => onDelete(task)}>
              Delete
            </Button>
          </div>
        </div>
      ) : null}
    </Panel>
  );
}
