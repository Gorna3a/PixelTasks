import { useMemo, useState } from "react";
import { Inbox, LoaderCircle, Plus, Search } from "lucide-react";
import { TaskForm } from "../components/tasks/TaskForm";
import { TaskCard } from "../components/tasks/TaskCard";
import { TagFilter } from "../components/tags/TagFilter";
import { TagManager } from "../components/tags/TagManager";
import { Button } from "../components/ui/Button";
import { useProjects } from "../hooks/useProjects";
import { useTags } from "../hooks/useTags";
import { useTasks } from "../hooks/useTasks";
import { filterTasks, sortTasks, taskStats } from "../services/taskService";
import type { PageId, TaskDraft, TaskFilter, TaskSort } from "../types";

interface TasksPageProps {
  onNavigate: (page: PageId) => void;
}

const TASK_FILTERS: { id: TaskFilter; label: string }[] = [
  { id: "all", label: "All tasks" },
  { id: "active", label: "Active" },
  { id: "completed", label: "Completed" },
];

const TASK_SORTS: { id: TaskSort; label: string }[] = [
  { id: "created", label: "Recently created" },
  { id: "due", label: "Due date" },
  { id: "priority", label: "Priority" },
];

export function TasksPage({ onNavigate }: TasksPageProps) {
  const {
    tasks,
    status,
    error,
    saveError,
    createTask,
    updateTask,
    toggleTask,
    toggleSubtask,
    deleteTask,
    removeTagFromTasks,
  } = useTasks();
  const { projects } = useProjects();
  const {
    tags,
    tagError,
    saveError: tagSaveError,
    clearTagError,
    createTag,
    renameTag,
    deleteTag,
  } = useTags();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [sort, setSort] = useState<TaskSort>("created");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  const editingTask = tasks.find((task) => task.id === editingTaskId) ?? null;
  const projectNameById = useMemo(
    () => new Map(projects.map((project) => [project.id, project.name])),
    [projects],
  );
  const projectScopedTasks = useMemo(() => {
    if (projectFilter === "standalone") {
      return tasks.filter((task) => task.projectId == null);
    }
    if (projectFilter === "all") {
      return tasks;
    }
    return tasks.filter((task) => task.projectId === projectFilter);
  }, [tasks, projectFilter]);
  const visibleTasks = useMemo(
    () => sortTasks(filterTasks(projectScopedTasks, filter, query, selectedTagIds), sort),
    [projectScopedTasks, filter, query, selectedTagIds, sort],
  );
  const stats = useMemo(() => taskStats(tasks), [tasks]);

  const handleCreate = async (draft: TaskDraft) => {
    await createTask(draft);
    setFormOpen(false);
    setEditingTaskId(null);
  };

  const handleUpdate = async (draft: TaskDraft) => {
    if (!editingTask) return;
    await updateTask(editingTask.id, draft);
    setFormOpen(false);
    setEditingTaskId(null);
  };

  const handleToggleComplete = async (taskId: string) => {
    await toggleTask(taskId);
  };

  const handleDelete = async (taskId: string) => {
    await deleteTask(taskId);
    if (editingTaskId === taskId) setEditingTaskId(null);
  };

  const resetTaskFilters = () => {
    setQuery("");
    setFilter("all");
    setSort("created");
    setProjectFilter("all");
    setSelectedTagIds([]);
  };

  const handleDeleteTag = async (tagId: string) => {
    await deleteTag(tagId);
    await removeTagFromTasks(tagId);
    setSelectedTagIds((current) => current.filter((id) => id !== tagId));
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-label flex items-center gap-2">
            <span aria-hidden="true" className="pixel-status-led" />
            Module // tasks
          </p>
          <h1 className="mt-2 font-display text-[clamp(2rem,5vw,3.2rem)] uppercase leading-[0.95] tracking-[0.01em]">
            My Tasks
          </h1>
          <p className="mt-2 max-w-[64ch] text-[12px] leading-relaxed text-muted sm:text-sm">
            Local task management for your quest log. Tasks persist through the shared storage
            boundary on desktop and Android.
          </p>
        </div>
        <Button
          variant="primary"
          className="shrink-0"
          onClick={() => {
            setEditingTaskId(null);
            setFormOpen(true);
          }}
        >
          <Plus size={15} aria-hidden="true" />
          Add task
        </Button>
      </header>

      {formOpen || editingTask ? (
        <TaskForm
          key={editingTask?.id ?? "new-task"}
          task={editingTask}
          submitLabel={editingTask ? "Save task" : "Add task"}
          availableTags={tags}
          onSubmit={editingTask ? handleUpdate : handleCreate}
          onCancel={() => {
            setFormOpen(false);
            setEditingTaskId(null);
          }}
        />
      ) : null}

      {error ? (
        <div className="border-[3px] border-line bg-yellow px-4 py-3 font-display text-[9px] uppercase tracking-[0.06em] text-ink">
          {error}
        </div>
      ) : null}

      {saveError ? (
        <div className="border-[3px] border-line bg-yellow px-4 py-3 font-display text-[9px] uppercase tracking-[0.06em] text-ink">
          {saveError}
        </div>
      ) : null}

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)] xl:items-start">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-line px-4 py-3.5 sm:px-5">
            <h2 className="font-display text-xl uppercase leading-none sm:text-2xl">Task list</h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
              {tasks.length} stored // {visibleTasks.length} shown
            </span>
          </div>

          <div className="space-y-4 p-4 sm:p-5">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search tasks"
                aria-label="Search tasks"
                className="w-full border-[3px] border-line bg-page py-2 pl-9 pr-3 font-mono text-[12px] uppercase placeholder:text-muted"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Task filter">
                {TASK_FILTERS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setFilter(option.id)}
                    aria-pressed={filter === option.id}
                    className={
                      filter === option.id
                        ? "border-[3px] border-line bg-accent px-2 py-2 font-display text-[9px] uppercase tracking-[0.06em] text-ink"
                        : "border-[3px] border-line bg-page px-2 py-2 font-display text-[9px] uppercase tracking-[0.06em] text-muted hover:bg-surface-2"
                    }
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 font-display text-[9px] uppercase tracking-[0.08em] text-muted">
                  Sort
                  <select
                    value={sort}
                    onChange={(event) => setSort(event.target.value as TaskSort)}
                    className="border-[3px] border-line bg-page px-2 py-2 font-mono text-[10px] uppercase"
                  >
                    {TASK_SORTS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-2 font-display text-[9px] uppercase tracking-[0.08em] text-muted">
                  Project
                  <select
                    value={projectFilter}
                    onChange={(event) => setProjectFilter(event.target.value)}
                    className="border-[3px] border-line bg-page px-2 py-2 font-mono text-[10px] uppercase"
                  >
                    <option value="all">All projects</option>
                    <option value="standalone">Standalone</option>
                    {projects.map((candidate) => (
                      <option key={candidate.id} value={candidate.id}>
                        {candidate.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <TagFilter tags={tags} selectedTagIds={selectedTagIds} onChange={setSelectedTagIds} />

            {status === "loading" ? (
              <div className="flex items-center justify-center gap-3 border-[3px] border-line bg-page px-4 py-8 text-muted">
                <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                <span className="font-display text-[10px] uppercase tracking-[0.08em]">Loading tasks</span>
              </div>
            ) : visibleTasks.length > 0 ? (
              <div className="grid gap-3">
                {visibleTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    tags={tags}
                    onToggleComplete={handleToggleComplete}
                    onToggleSubtask={(taskId, subtaskId) => void toggleSubtask(taskId, subtaskId)}
                    onEdit={(taskToEdit) => {
                      setEditingTaskId(taskToEdit.id);
                      setFormOpen(true);
                    }}
                    onDelete={(taskToDelete) => handleDelete(taskToDelete.id)}
                    projectName={task.projectId ? projectNameById.get(task.projectId) ?? null : null}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 border-[3px] border-line bg-page px-4 py-8 text-center">
                <Inbox size={20} className="text-muted" aria-hidden="true" />
                <p className="font-display text-[12px] uppercase leading-tight text-muted">
                  {tasks.length === 0 ? "No tasks yet // add your first task" : "No tasks match your filters"}
                </p>
                <p className="text-[11px] text-muted">
                  {tasks.length === 0
                    ? "Your local task store is empty."
                    : "Try a different search or filter."}
                </p>
                {tasks.length === 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTaskId(null);
                        setFormOpen(true);
                      }}
                      className="pixel-button pixel-button--primary mt-2"
                    >
                      <Plus size={15} aria-hidden="true" />
                      Add task
                    </button>
                    <Button variant="quiet" className="mt-2" onClick={() => onNavigate("home")}>
                      Back to dashboard
                    </Button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={resetTaskFilters}
                    className="pixel-button pixel-button--quiet mt-2"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t-[3px] border-line bg-surface-2 px-4 py-2.5 font-display text-[8px] uppercase tracking-[0.08em] text-muted sm:px-5">
            <span>Task actions // persisted locally</span>
            <span>Stats // live</span>
          </div>
        </div>

        <div className="space-y-4">
          <div className="pixel-panel bg-surface p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="section-label">Task stats</p>
              <span className="font-display text-[9px] uppercase tracking-[0.08em] text-muted">Live</span>
            </div>
            <dl className="mt-4 space-y-3">
              {stats.map((stat) => (
                <div key={stat.id} className="flex items-center justify-between gap-3 border-t-[3px] border-line pt-3 first:border-t-0">
                  <dt className="font-display text-[9px] uppercase tracking-[0.06em] text-muted">{stat.label}</dt>
                  <dd className="font-mono text-[11px] uppercase tracking-[0.04em]">
                    {stat.value} // {stat.note}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <TagManager
            tags={tags}
            tagError={tagError}
            saveError={tagSaveError}
            onCreate={createTag}
            onRename={renameTag}
            onDelete={handleDeleteTag}
            onClearError={clearTagError}
          />
        </div>
      </section>
    </div>
  );
}
