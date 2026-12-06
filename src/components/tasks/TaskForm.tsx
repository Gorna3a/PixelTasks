import { useState, type FormEvent } from "react";
import { Button } from "../ui/Button";
import type { Task, TaskDraft, TaskPriority } from "../../types";

interface TaskFormProps {
  task?: Task | null;
  submitLabel: string;
  onSubmit: (draft: TaskDraft) => void | Promise<unknown>;
  onCancel: () => void;
  projectId?: string | null;
  initialDueDate?: string | null;
}

const PRIORITIES: TaskPriority[] = ["high", "medium", "low"];

export function TaskForm({ task, submitLabel, onSubmit, onCancel, projectId = null, initialDueDate = null }: TaskFormProps) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? "medium");
  const [dueDate, setDueDate] = useState(task?.dueDate ?? initialDueDate ?? "");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0) {
      setError("Task title is required.");
      return;
    }

    await onSubmit({
      title: trimmedTitle,
      description,
      priority,
      dueDate: dueDate || null,
      projectId: task ? task.projectId ?? null : projectId,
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
