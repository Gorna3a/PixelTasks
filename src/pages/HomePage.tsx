import { EncouragementPanel } from "../components/dashboard/EncouragementPanel";
import { ProjectsPanel } from "../components/dashboard/ProjectsPanel";
import { StatCard } from "../components/dashboard/StatCard";
import { TaskPanel } from "../components/dashboard/TaskPanel";
import { UpcomingSchedulePanel } from "../components/dashboard/UpcomingSchedulePanel";
import { WelcomePanel } from "../components/dashboard/WelcomePanel";
import { useProjects } from "../hooks/useProjects";
import { useTasks } from "../hooks/useTasks";
import { taskStats } from "../services/taskService";
import type { PageId } from "../types";

interface HomePageProps {
  onNavigate: (page: PageId) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { tasks } = useTasks();
  const { projects } = useProjects();
  const stats = taskStats(tasks);

  return (
    <div className="space-y-5 sm:space-y-6">
      <WelcomePanel />

      <section aria-labelledby="dashboard-stats-heading">
        <div className="mb-2.5 flex items-center justify-between gap-3 px-0.5">
          <h2 id="dashboard-stats-heading" className="section-label">
            Today at a glance
          </h2>
          <span className="font-display text-[8px] uppercase tracking-[0.1em] text-muted">
            03 metrics
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          {stats.map((stat) => (
            <StatCard key={stat.id} stat={stat} />
          ))}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.9fr)] xl:items-start">
        <TaskPanel tasks={tasks} onOpenTasks={() => onNavigate("tasks")} />

        <div className="grid items-start gap-5 sm:grid-cols-2 xl:grid-cols-1">
          <UpcomingSchedulePanel tasks={tasks} projects={projects} onOpenCalendar={() => onNavigate("calendar")} />
          <ProjectsPanel projects={projects} tasks={tasks} onOpenProjects={() => onNavigate("projects")} />
          <EncouragementPanel />
        </div>
      </div>

      <p className="flex flex-wrap items-center gap-2 font-display text-[8px] uppercase tracking-[0.08em] text-muted">
        <span aria-hidden="true" className="h-2 w-2 border border-line bg-surface-2" />
        Task and project data // stored locally
      </p>
    </div>
  );
}
