import { useState, type FormEvent } from "react";
import { Button } from "../ui/Button";
import type { Project, ProjectDraft } from "../../types";

interface ProjectFormProps {
  project?: Project | null;
  submitLabel: string;
  onSubmit: (draft: ProjectDraft) => void | Promise<unknown>;
  onCancel: () => void;
}

const PROJECT_COLORS = [
  { value: "#A6E000", label: "Lime" },
  { value: "#FF6B1A", label: "Orange" },
  { value: "#FFE600", label: "Yellow" },
];

export function ProjectForm({ project, submitLabel, onSubmit, onCancel }: ProjectFormProps) {
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [color, setColor] = useState(project?.color ?? PROJECT_COLORS[0].value);
  const [dueDate, setDueDate] = useState(project?.dueDate ?? "");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      setError("Project name is required.");
      return;
    }

    await onSubmit({
      name: trimmedName,
      description,
      color,
      dueDate: dueDate || null,
    });
  };

  return (
    <div className="pixel-panel overflow-hidden">
      <form className="p-4 sm:p-5" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="project-name" className="section-label">
            Project name
          </label>
          <input
            id="project-name"
            name="project-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Project name"
            autoComplete="off"
            className="mt-2 w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[12px] uppercase placeholder:text-muted"
          />
        </div>

        <div className="mt-4">
          <label htmlFor="project-description" className="section-label">
            Description
          </label>
          <textarea
            id="project-description"
            name="project-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            placeholder="Optional project notes"
            className="mt-2 w-full resize-y border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px] uppercase placeholder:text-muted"
          />
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="project-color" className="section-label">
              Color
            </label>
            <select
              id="project-color"
              name="project-color"
              value={color}
              onChange={(event) => setColor(event.target.value)}
              className="mt-2 w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px] uppercase"
            >
              {PROJECT_COLORS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="project-due-date" className="section-label">
              Due date
            </label>
            <input
              id="project-due-date"
              name="project-due-date"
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
