import { Pencil, Trash2 } from "lucide-react";
import { projectProgress } from "../../services/taskService";
import { IconButton } from "../ui/IconButton";
import { Panel } from "../ui/Panel";
import { PixelProgress } from "../ui/PixelProgress";
import type { Project } from "../../types";
import type { Task } from "../../types";

interface ProjectCardProps {
  project: Project;
  tasks: Task[];
  onOpen: (projectId: string) => void;
  onEdit: (projectId: string) => void;
  onDelete: (projectId: string) => void;
}

export function ProjectCard({ project, tasks, onOpen, onEdit, onDelete }: ProjectCardProps) {
  const progress = projectProgress(tasks, project.id);

  return (
    <Panel className="overflow-hidden">
      <button
        type="button"
        onClick={() => onOpen(project.id)}
        className="block w-full text-left p-4 sm:p-5"
        aria-label={`Open project ${project.name}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-[15px] uppercase leading-tight">{project.name}</h3>
            {project.description ? (
              <p className="mt-1 text-[11px] leading-relaxed text-muted">{project.description}</p>
            ) : null}
          </div>
          <span
            aria-hidden="true"
            className="h-3 w-3 shrink-0 border-2 border-line"
            style={{ backgroundColor: project.color }}
          />
        </div>

        <div className="mt-4">
          <PixelProgress value={progress.progress} label={`${project.name} progress`} tone="accent" />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
          <span>
            {progress.completed}/{progress.total} tasks
          </span>
          <span>{progress.progress}% done</span>
        </div>

        {project.dueDate ? (
          <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
            Due {project.dueDate}
          </p>
        ) : null}
      </button>

      <div className="flex items-center justify-between gap-2 border-t-[3px] border-line bg-surface-2 px-3 py-2.5">
        <span className="font-display text-[8px] uppercase tracking-[0.08em] text-muted">Project</span>
        <div className="flex gap-2">
          <IconButton label={`Edit project ${project.name}`} onClick={() => onEdit(project.id)}>
            <Pencil size={14} aria-hidden="true" />
          </IconButton>
          <IconButton label={`Delete project ${project.name}`} onClick={() => onDelete(project.id)}>
            <Trash2 size={14} aria-hidden="true" />
          </IconButton>
        </div>
      </div>
    </Panel>
  );
}
