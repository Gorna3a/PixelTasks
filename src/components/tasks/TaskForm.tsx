import { useState, type FormEvent } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { Button } from "../ui/Button";
import { IconButton } from "../ui/IconButton";
import { PixelProgress } from "../ui/PixelProgress";
import { buildSubtask } from "../../services/taskService";
import { cn } from "../../lib/cn";
import type { Subtask, Task, TaskDraft, TaskPriority, TaskRecurrence } from "../../types";

interface TaskFormProps {
  task?: Task | null;
  submitLabel: string;
  onSubmit: (draft: TaskDraft) => void | Promise<unknown>;
  onCancel: () => void;
  projectId?: string | null;
  initialDueDate?: string | null;
}

const PRIORITIES: TaskPriority[] = ["high", "medium", "low"];

const RECURRENCE_OPTIONS: { value: TaskRecurrence; label: string }[] = [
  { value: "none", label: "Does not repeat" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

export function TaskForm({ task, submitLabel, onSubmit, onCancel, projectId = null, initialDueDate = null }: TaskFormProps) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? "medium");
  const [dueDate, setDueDate] = useState(task?.dueDate ?? initialDueDate ?? "");
  const [recurrence, setRecurrence] = useState<TaskRecurrence>(task?.recurrence ?? "none");
  const [subtasks, setSubtasks] = useState<Subtask[]>(task?.subtasks ?? []);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [subtaskError, setSubtaskError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const completedSubtasks = subtasks.filter((subtask) => subtask.completed).length;
  const checklistPercent = subtasks.length > 0 ? Math.round((completedSubtasks / subtasks.length) * 100) : 0;

  const addSubtask = () => {
    const trimmed = newSubtaskTitle.trim();
    if (trimmed.length === 0) {
      setSubtaskError("Checklist items need a title.");
      return;
    }

    setSubtasks((current) => [...current, buildSubtask(trimmed)]);
    setNewSubtaskTitle("");
    setSubtaskError(null);
  };

  const updateSubtaskTitle = (id: string, nextTitle: string) => {
    setSubtasks((current) =>
      current.map((subtask) => (subtask.id === id ? { ...subtask, title: nextTitle } : subtask)),
    );
    if (subtaskError) setSubtaskError(null);
  };

  const toggleSubtask = (id: string) => {
    setSubtasks((current) =>
      current.map((subtask) =>
        subtask.id === id ? { ...subtask, completed: !subtask.completed } : subtask,
      ),
    );
  };

  const deleteSubtask = (id: string) => {
    setSubtasks((current) => current.filter((subtask) => subtask.id !== id));
    setSubtaskError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0) {
      setError("Task title is required.");
      return;
    }

    const trimmedSubtasks = subtasks.map((subtask) => ({ ...subtask, title: subtask.title.trim() }));
    if (trimmedSubtasks.some((subtask) => subtask.title.length === 0)) {
      setSubtaskError("Checklist items need a title. Fill them in or delete the empty row.");
      return;
    }

    await onSubmit({
      title: trimmedTitle,
      description,
      priority,
      dueDate: dueDate || null,
      projectId: task ? task.projectId ?? null : projectId,
      subtasks: trimmedSubtasks,
      recurrence,
    });
  };

  return (
    <div className="pixel-panel overflow-hidden">
      <form className="p-4 sm:p-5" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="task-title" className="section-label">
            Task title
          </label>
          <input
            id="task-title"
            name="task-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Task title"
            autoComplete="off"
            className="mt-2 w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[12px] uppercase placeholder:text-muted"
          />
        </div>

        <div className="mt-4">
          <label htmlFor="task-description" className="section-label">
            Description
          </label>
          <textarea
            id="task-description"
            name="task-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            placeholder="Optional details"
            className="mt-2 w-full resize-y border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px] uppercase placeholder:text-muted"
          />
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="task-priority" className="section-label">
              Priority
            </label>
            <select
              id="task-priority"
              name="task-priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value as TaskPriority)}
              className="mt-2 w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px] uppercase"
            >
              {PRIORITIES.map((option) => (
                <option key={option} value={option}>
                  {option === "high" ? "High" : option === "medium" ? "Med" : "Low"}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="task-due-date" className="section-label">
              Due date
            </label>
            <input
              id="task-due-date"
              name="task-due-date"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className="mt-2 w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px] uppercase"
            />
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="task-recurrence" className="section-label">
            Repeat
          </label>
          <select
            id="task-recurrence"
            name="task-recurrence"
            value={recurrence}
            onChange={(event) => setRecurrence(event.target.value as TaskRecurrence)}
            className="mt-2 w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px] uppercase"
          >
            {RECURRENCE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            {recurrence === "none"
              ? "One-time task."
              : "Completing this task creates its next occurrence and keeps this one in history."}
          </p>
        </div>

        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="section-label">Checklist</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
              {completedSubtasks}/{subtasks.length} complete
            </span>
          </div>

          {subtasks.length > 0 ? (
            <>
              <PixelProgress
                className="mt-2"
                value={checklistPercent}
                label={`Checklist progress for ${title.trim() || "task"}`}
              />
              <ul className="mt-2 space-y-2">
                {subtasks.map((subtask, index) => (
                  <li
                    key={subtask.id}
                    className="flex items-center gap-2 border-[3px] border-line bg-page px-2 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSubtask(subtask.id)}
                      aria-pressed={subtask.completed}
                      aria-label={
                        subtask.completed
                          ? `Mark checklist item ${index + 1} as incomplete`
                          : `Mark checklist item ${index + 1} as complete`
                      }
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center border-[2px] border-line bg-page",
                        subtask.completed && "bg-accent",
                      )}
                    >
                      {subtask.completed ? <Check size={12} aria-hidden="true" /> : null}
                    </button>

                    <input
                      type="text"
                      value={subtask.title}
                      onChange={(event) => updateSubtaskTitle(subtask.id, event.target.value)}
                      aria-label={`Checklist item ${index + 1}`}
                      placeholder="Checklist item"
                      autoComplete="off"
                      className={cn(
                        "min-w-0 flex-1 bg-transparent font-mono text-[11px] uppercase placeholder:text-muted focus:outline-none",
                        subtask.completed && "text-muted line-through",
                      )}
                    />

                    <IconButton
                      label={`Delete checklist item ${index + 1}`}
                      onClick={() => deleteSubtask(subtask.id)}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </IconButton>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-2 border-[3px] border-line bg-page px-3 py-2 text-[11px] text-muted">
              No checklist items yet. Add small steps to break down this task.
            </p>
          )}

          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id="task-subtask-input"
              name="task-subtask-input"
              type="text"
              value={newSubtaskTitle}
              onChange={(event) => {
                setNewSubtaskTitle(event.target.value);
                if (subtaskError) setSubtaskError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addSubtask();
                }
              }}
              placeholder="Add checklist item"
              autoComplete="off"
              aria-label="New checklist item"
              className="w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px] uppercase placeholder:text-muted"
            />
            <Button variant="quiet" className="shrink-0" onClick={addSubtask}>
              <Plus size={14} aria-hidden="true" />
              Add
            </Button>
          </div>

          {subtaskError ? (
            <p role="alert" className="mt-2 border-[3px] border-line bg-yellow px-3 py-2 font-display text-[9px] uppercase tracking-[0.06em] text-ink">
              {subtaskError}
            </p>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="mt-4 border-[3px] border-line bg-yellow px-3 py-2 font-display text-[9px] uppercase tracking-[0.06em] text-ink">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="primary" type="submit">
            {submitLabel}
          </Button>
          <Button variant="quiet" type="button" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
