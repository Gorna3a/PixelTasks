import type { DragEvent } from "react";
import { TaskTagList } from "../tags/TaskTagList";
import {
  PRIORITY_LABELS,
  RECURRENCE_LABELS,
  formatDueLabel,
  subtaskProgress,
  taskPriorityTone,
} from "../../services/taskService";
import { cn } from "../../lib/cn";
import type { Tag, Task, TaskStatus } from "../../types";
import { Badge } from "../ui/Badge";
import { Panel } from "../ui/Panel";
import { PixelProgress } from "../ui/PixelProgress";

interface KanbanBoardProps {
  tasks: Task[];
  tags?: Tag[];
  onMoveTask: (taskId: string, status: TaskStatus) => void;
  onUnassignTask?: (taskId: string) => void;
}

const COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: "todo", label: "To Do" },
  { id: "in_progress", label: "In Progress" },
  { id: "done", label: "Done" },
];

export function KanbanBoard({ tasks, tags = [], onMoveTask, onUnassignTask }: KanbanBoardProps) {
  const handleDrop = (status: TaskStatus) => (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const taskId = event.dataTransfer.getData("text/task-id");
    if (taskId) {
      onMoveTask(taskId, status);
    }
  };

  const handleDragStart = (taskId: string) => (event: DragEvent<HTMLDivElement>) => {
    event.dataTransfer.setData("text/task-id", taskId);
    event.dataTransfer.effectAllowed = "move";
  };

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {COLUMNS.map((column) => {
        const columnTasks = tasks
          .filter((task) => task.status === column.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

        return (
          <Panel key={column.id} className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b-[3px] border-line bg-surface-2 px-4 py-3">
              <h3 className="font-display text-[12px] uppercase leading-none tracking-wide">{column.label}</h3>
              <span className="font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
                {columnTasks.length}
              </span>
            </div>

            <div
              className="min-h-[140px] space-y-3 p-3"
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
              }}
              onDrop={handleDrop(column.id)}
            >
              {columnTasks.length > 0 ? (
                columnTasks.map((task) => {
                  const checklist = subtaskProgress(task.subtasks);

                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={handleDragStart(task.id)}
                      className={cn(
                        "border-[3px] border-line bg-page p-3",
                        task.completed && "opacity-70",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-display text-[11px] uppercase leading-tight">{task.title}</p>
                        <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                          <Badge tone={taskPriorityTone(task.priority)}>{PRIORITY_LABELS[task.priority] ?? task.priority}</Badge>
                          {task.recurrence !== "none" ? <Badge tone="surface">{RECURRENCE_LABELS[task.recurrence]}</Badge> : null}
                        </div>
                      </div>

                      <TaskTagList tagIds={task.tagIds} tags={tags} className="mt-2" />

                      {checklist.total > 0 ? (
                        <div className="mt-2">
                          <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                            <span>Checklist</span>
                            <span>{checklist.completed}/{checklist.total}</span>
                          </div>
                          <PixelProgress
                            className="mt-1"
                            value={checklist.percent}
                            label={`Checklist progress for ${task.title}`}
                          />
                        </div>
                      ) : null}

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Move ${task.title}`}
                          value={task.status}
                          onChange={(event) => onMoveTask(task.id, event.target.value as TaskStatus)}
                          className="border-[3px] border-line bg-page px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.04em]"
                        >
                          <option value="todo">To Do</option>
                          <option value="in_progress">In Progress</option>
                          <option value="done">Done</option>
                        </select>
                        <span className="font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                          Due {formatDueLabel(task)}
                        </span>
                      </div>

                      {onUnassignTask ? (
                        <button
                          type="button"
                          onClick={() => onUnassignTask(task.id)}
                          className="mt-2 font-display text-[8px] uppercase tracking-[0.08em] text-muted underline decoration-2 underline-offset-2 hover:text-ink"
                        >
                          Remove from project
                        </button>
                      ) : null}
                    </div>
                  );
                })
              ) : (
                <p className="px-2 py-6 text-center font-display text-[9px] uppercase tracking-[0.08em] text-muted">
                  No tasks // clear column
                </p>
              )}
            </div>
          </Panel>
        );
      })}
    </div>
  );
}
