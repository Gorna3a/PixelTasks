import { useMemo, useState } from "react";
import { FolderKanban, Pencil, Plus } from "lucide-react";
import { TaskForm } from "../components/tasks/TaskForm";
import { KanbanBoard } from "../components/projects/KanbanBoard";
import { ProjectCard } from "../components/projects/ProjectCard";
import { ProjectForm } from "../components/projects/ProjectForm";
import { useProjects } from "../hooks/useProjects";
import { useTags } from "../hooks/useTags";
import { useTasks } from "../hooks/useTasks";
import { projectProgress } from "../services/taskService";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import { PixelProgress } from "../components/ui/PixelProgress";
import type { PageId, Project, ProjectDraft } from "../types";

interface ProjectsPageProps {
  onNavigate: (page: PageId) => void;
  navigateToProject: (projectId: string) => void;
  projectId?: string | null;
}

export function ProjectsPage({ onNavigate, navigateToProject, projectId = null }: ProjectsPageProps) {
  const {
    projects,
    status: projectsStatus,
    error: projectsError,
    saveError: projectsSaveError,
    createProject,
    updateProject,
    deleteProject,
  } = useProjects();
  const { tasks, createTask, moveTaskStatus, assignTaskToProject } = useTasks();
  const { tags } = useTags();

  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [assignTaskId, setAssignTaskId] = useState("");

  const project: Project | null = projects.find((candidate) => candidate.id === projectId) ?? null;
  const projectTasks = useMemo(
    () => (project ? tasks.filter((task) => task.projectId === project.id) : []),
    [tasks, project],
  );
  const standaloneTasks = useMemo(() => tasks.filter((task) => task.projectId == null), [tasks]);

  const submitProjectDraft = async (draft: ProjectDraft) => {
    if (editingProject) {
      await updateProject(editingProject.id, draft);
    } else {
      await createProject(draft);
    }
    setFormOpen(false);
    setEditingProjectId(null);
  };

  const handleDeleteProject = async (id: string) => {
    await deleteProject(id);
    const affected = tasks.filter((task) => task.projectId === id);
    for (const task of affected) {
      await assignTaskToProject(task.id, null);
    }
    setConfirmingDeleteId(null);
    if (projectId === id) {
      onNavigate("projects");
    }
  };

  const editingProject = editingProjectId ? projects.find((candidate) => candidate.id === editingProjectId) ?? null : null;

  if (project) {
    const progress = projectProgress(tasks, project.id);

    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Module // projects"
          title={project.name}
          description={project.description ?? "Project workspace for the task engine."}
          action={
            <div className="flex flex-wrap gap-2">
              <Button variant="quiet" onClick={() => onNavigate("projects")}>
                Back to projects
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setEditingProjectId(project.id);
                  setFormOpen(true);
                }}
              >
                <Pencil size={14} aria-hidden="true" />
                Edit project
              </Button>
              <Button variant="primary" onClick={() => setConfirmingDeleteId(project.id)}>
                Delete project
              </Button>
            </div>
          }
        />

        {confirmingDeleteId === project.id ? (
          <Panel className="border-orange p-4 sm:p-5">
            <p className="font-display text-[11px] uppercase leading-tight">Delete this project?</p>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              The project will be removed. Its tasks will not be deleted — they will become standalone tasks.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void handleDeleteProject(project.id)}>
                Confirm delete
              </Button>
              <Button variant="quiet" onClick={() => setConfirmingDeleteId(null)}>
                Cancel
              </Button>
            </div>
          </Panel>
        ) : null}

        {formOpen && editingProject?.id === project.id ? (
          <ProjectForm
            project={editingProject}
            submitLabel="Save project"
            onSubmit={submitProjectDraft}
            onCancel={() => {
              setFormOpen(false);
              setEditingProjectId(null);
            }}
          />
        ) : null}

        <Panel className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-line bg-surface-2 px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="h-3 w-3 border-2 border-line"
                style={{ backgroundColor: project.color }}
              />
              <h2 className="font-display text-xl uppercase leading-none sm:text-2xl">Overview</h2>
            </div>
            {project.dueDate ? (
              <span className="font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
                Due {project.dueDate}
              </span>
            ) : null}
          </div>

          <div className="space-y-5 p-4 sm:p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="section-label">Progress</p>
                <span className="font-display text-[9px] uppercase tracking-[0.08em] text-muted">
                  {progress.progress}%
                </span>
              </div>
              <div className="mt-3">
                <PixelProgress value={progress.progress} label={`${project.name} progress`} tone="accent" />
              </div>
              <div className="mt-3 flex flex-wrap gap-4 font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                <span>{progress.total} tasks</span>
                <span>{progress.completed} completed</span>
                <span>{progress.pending} pending</span>
              </div>
            </div>

            <div>
              <h3 className="font-display text-[13px] uppercase leading-none tracking-wide">Task board</h3>
              <div className="mt-3">
                <KanbanBoard
                  tasks={projectTasks}
                  tags={tags}
                  onMoveTask={(taskId, status) => void moveTaskStatus(taskId, status)}
                  onUnassignTask={(taskId) => void assignTaskToProject(taskId, null)}
                />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => setTaskFormOpen(true)}>
                  <Plus size={15} aria-hidden="true" />
                  Add task
                </Button>
              </div>
            </div>

            <div className="border-t-[3px] border-line pt-4">
              <p className="section-label">Assign standalone task</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                <select
                  value={assignTaskId}
                  onChange={(event) => setAssignTaskId(event.target.value)}
                  className="w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px] uppercase sm:max-w-xs"
                  aria-label="Select a standalone task to assign"
                >
                  <option value="">Select standalone task</option>
                  {standaloneTasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))}
                </select>
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (!assignTaskId) return;
                    void assignTaskToProject(assignTaskId, project.id);
                    setAssignTaskId("");
                  }}
                >
                  Assign to project
                </Button>
              </div>
              {standaloneTasks.length === 0 ? (
                <p className="mt-2 text-[11px] text-muted">No standalone tasks available.</p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t-[3px] border-line bg-surface-2 px-4 py-2.5 font-display text-[8px] uppercase tracking-[0.08em] text-muted sm:px-5">
            <span>Task actions // persisted locally</span>
            <span>Add task // project scoped</span>
          </div>
        </Panel>

        {taskFormOpen ? (
          <TaskForm
            task={null}
            submitLabel="Add task"
            projectId={project.id}
            availableTags={tags}
            onSubmit={async (draft) => {
              await createTask({ ...draft, projectId: project.id });
              setTaskFormOpen(false);
            }}
            onCancel={() => setTaskFormOpen(false)}
          />
        ) : null}

        {projectsError ? (
          <div className="border-[3px] border-line bg-yellow px-4 py-3 font-display text-[9px] uppercase tracking-[0.06em] text-ink">
            {projectsError}
          </div>
        ) : null}

        {projectsSaveError ? (
          <div className="border-[3px] border-line bg-yellow px-4 py-3 font-display text-[9px] uppercase tracking-[0.06em] text-ink">
            {projectsSaveError}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module // projects"
        title="Projects"
        description="Local project tracks for your task engine. Tasks can be grouped without losing standalone work."
        action={
          <Button variant="primary" onClick={() => setFormOpen(true)}>
            <Plus size={15} aria-hidden="true" />
            Create project
          </Button>
        }
      />

      {projectsError ? (
        <div className="border-[3px] border-line bg-yellow px-4 py-3 font-display text-[9px] uppercase tracking-[0.06em] text-ink">
          {projectsError}
        </div>
      ) : null}

      {projectsSaveError ? (
        <div className="border-[3px] border-line bg-yellow px-4 py-3 font-display text-[9px] uppercase tracking-[0.06em] text-ink">
          {projectsSaveError}
        </div>
      ) : null}

      {projectsStatus === "loading" ? (
        <Panel className="p-6 text-center">
          <p className="font-display text-[11px] uppercase tracking-[0.08em] text-muted">Loading projects</p>
        </Panel>
      ) : projects.length === 0 ? (
        <Panel className="p-6 text-center">
          <FolderKanban size={20} className="mx-auto text-muted" aria-hidden="true" />
          <p className="mt-3 font-display text-[12px] uppercase leading-tight text-muted">
            No projects yet // create your first project
          </p>
          <p className="mt-2 text-[11px] text-muted">Projects group tasks into local tracks.</p>
        </Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((candidate) => (
            <ProjectCard
              key={candidate.id}
              project={candidate}
              tasks={tasks}
              onOpen={(id) => navigateToProject(id)}
              onEdit={(id) => {
                setEditingProjectId(id);
                setFormOpen(true);
                navigateToProject(id);
              }}
              onDelete={(id) => {
                setConfirmingDeleteId(id);
                navigateToProject(id);
              }}
            />
          ))}
        </div>
      )}

      {formOpen || editingProject ? (
        <ProjectForm
          project={editingProject}
          submitLabel={editingProject ? "Save project" : "Create project"}
          onSubmit={submitProjectDraft}
          onCancel={() => {
            setFormOpen(false);
            setEditingProjectId(null);
          }}
        />
      ) : null}
    </div>
  );
}
