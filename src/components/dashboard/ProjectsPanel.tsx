import { ArrowUpRight } from "lucide-react";
import { projectProgress } from "../../services/taskService";
import type { Project, Task } from "../../types";
import { Button } from "../ui/Button";
import { Panel } from "../ui/Panel";
import { PixelProgress } from "../ui/PixelProgress";
import { SectionHeading } from "../ui/SectionHeading";

interface ProjectsPanelProps {
  projects: Project[];
  tasks: Task[];
  onOpenProjects: () => void;
}

export function ProjectsPanel({ projects, tasks, onOpenProjects }: ProjectsPanelProps) {
  const visibleProjects = projects.slice(0, 3);

  return (
    <Panel className="overflow-hidden">
      <SectionHeading
        kicker="Project tracks"
        title="Projects"
        action={
          <Button
            variant="quiet"
            onClick={onOpenProjects}
            className="shrink-0 py-1.5 text-[9px] sm:text-[10px]"
          >
            View all projects
            <ArrowUpRight size={14} aria-hidden="true" />
          </Button>
        }
      />

      <div className="divide-y-[3px] divide-line">
        {visibleProjects.length > 0 ? (
          visibleProjects.map((project) => {
            const progress = projectProgress(tasks, project.id);
            const percent = progress.progress;

            return (
              <div
                key={project.id}
                className="flex items-center gap-3 border-b-[3px] border-line p-4 last:border-b-0 sm:p-5"
              >
                <span
                  aria-hidden="true"
                  className="h-8 w-8 shrink-0 border-[3px] border-line"
                  style={{ backgroundColor: project.color }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[12px] uppercase leading-tight tracking-[0.02em]">
                    {project.name}
                  </p>
                  <div className="mt-2">
                    <PixelProgress value={percent} label={`${project.name} progress`} tone="accent" />
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
                  {progress.completed}/{progress.total}
                </span>
              </div>
            );
          })
        ) : (
          <div className="p-6 text-center">
            <p className="font-display text-[12px] uppercase leading-tight text-muted">
              No projects // create one to group tasks
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t-[3px] border-line bg-surface-2 px-4 py-2.5 font-display text-[8px] uppercase tracking-[0.08em] text-muted sm:px-5">
        <span>Projects // stage 03 live</span>
        <span>Tasks stay local</span>
      </div>
    </Panel>
  );
}
