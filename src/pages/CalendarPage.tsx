import { useMemo, useState } from "react";
import { Bell, CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { TaskForm } from "../components/tasks/TaskForm";
import { TagFilter } from "../components/tags/TagFilter";
import { TaskTagList } from "../components/tags/TaskTagList";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import { PixelProgress } from "../components/ui/PixelProgress";
import { useProjects } from "../hooks/useProjects";
import { useTags } from "../hooks/useTags";
import { useTasks } from "../hooks/useTasks";
import { filterCalendarTasks, overdueTasks, tasksForDate, upcomingTasks } from "../services/calendarService";
import {
  addDays,
  addMonths,
  formatDateKey,
  formatMonthLabel,
  getMonthGrid,
  getWeekDays,
  isDateKey,
  todayKey,
  toDateKey,
} from "../services/dateUtils";
import { formatReminderLabel } from "../services/reminderService";
import {
  RECURRENCE_LABELS,
  formatDueLabel,
  PRIORITY_LABELS,
  subtaskProgress,
  taskPriorityTone,
} from "../services/taskService";
import { cn } from "../lib/cn";
import type { Task, TaskDraft } from "../types";
import type { CalendarFilters, CalendarStatusFilter, CalendarView } from "../types/calendar";

interface CalendarPageProps {
  navigateToProject: (projectId: string) => void;
}

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const VIEW_OPTIONS: { id: CalendarView; label: string }[] = [
  { id: "month", label: "Month" },
  { id: "week", label: "Week" },
  { id: "day", label: "Day" },
];

const STATUS_OPTIONS: { id: CalendarStatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "completed", label: "Completed" },
];

export function CalendarPage({ navigateToProject }: CalendarPageProps) {
  const { tasks, createTask, updateTask, toggleTask } = useTasks();
  const { projects } = useProjects();
  const { tags } = useTags();

  const today = todayKey();
  const todayDate = new Date();
  const [view, setView] = useState<CalendarView>("month");
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [monthCursor, setMonthCursor] = useState({ year: todayDate.getFullYear(), monthIndex: todayDate.getMonth() });
  const [filters, setFilters] = useState<CalendarFilters>({ status: "all", priority: "all", projectId: "all", tagIds: [] });
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const editingTask = tasks.find((task) => task.id === editingTaskId) ?? null;
  const projectNameById = useMemo(() => new Map(projects.map((project) => [project.id, project.name])), [projects]);

  const filteredTasks = useMemo(() => filterCalendarTasks(tasks, filters), [tasks, filters]);
  const scheduledTasks = useMemo(() => filteredTasks.filter((task) => isDateKey(task.dueDate)), [filteredTasks]);

  const monthDays = useMemo(() => getMonthGrid(monthCursor.year, monthCursor.monthIndex), [monthCursor]);
  const weekDays = useMemo(() => getWeekDays(selectedDate), [selectedDate]);
  const selectedDayTasks = useMemo(() => tasksForDate(scheduledTasks, selectedDate), [scheduledTasks, selectedDate]);

  const overdue = useMemo(() => overdueTasks(filteredTasks), [filteredTasks]);
  const upcoming = useMemo(() => upcomingTasks(filteredTasks), [filteredTasks]);
  const dueToday = useMemo(() => tasksForDate(filteredTasks, today).filter((task) => !task.completed), [filteredTasks, today]);

  // selectedDate drives the daily agenda panel below; month/week grids show visible ranges.

  const openNewTask = (dateKey: string) => {
    setSelectedDate(dateKey);
    setEditingTaskId(null);
    setFormOpen(true);
  };

  const openEditTask = (task: Task) => {
    setEditingTaskId(task.id);
    setFormOpen(true);
  };

  const handleSubmit = async (draft: TaskDraft) => {
    if (editingTask) {
      await updateTask(editingTask.id, draft);
    } else {
      await createTask({ ...draft, dueDate: draft.dueDate ?? selectedDate });
    }
    setFormOpen(false);
    setEditingTaskId(null);
  };

  const moveMonth = (delta: number) => {
    setMonthCursor((current) => addMonths(current.year, current.monthIndex, delta));
  };

  const moveWeek = (delta: number) => {
    const next = addDays(selectedDate, delta * 7);
    setSelectedDate(next);
    const parsed = new Date(`${next}T00:00:00`);
    setMonthCursor({ year: parsed.getFullYear(), monthIndex: parsed.getMonth() });
  };

  const goToday = () => {
    const now = new Date();
    setSelectedDate(todayKey());
    setMonthCursor({ year: now.getFullYear(), monthIndex: now.getMonth() });
  };

  const onSelectDate = (dateKey: string) => {
    setSelectedDate(dateKey);
    const parsed = new Date(`${dateKey}T00:00:00`);
    setMonthCursor({ year: parsed.getFullYear(), monthIndex: parsed.getMonth() });
  };

  const renderTaskRow = (task: Task) => {
    const projectName = task.projectId ? projectNameById.get(task.projectId) ?? "Project" : "Standalone";
    const checklist = subtaskProgress(task.subtasks);
    return (
      <article key={task.id} className={cn("border-[3px] border-line bg-page p-3", task.completed && "opacity-75")}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className={cn("font-display text-[11px] uppercase leading-tight", task.completed && "line-through text-muted")}>
              {task.title}
            </h4>
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
              {projectName} // {formatDueLabel(task)}
              {task.reminder ? (
                <span className="ml-2 inline-flex items-center gap-1">
                  <Bell size={9} aria-hidden="true" />
                  {formatReminderLabel(task.reminder)}
                </span>
              ) : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone={taskPriorityTone(task.priority)}>{PRIORITY_LABELS[task.priority]}</Badge>
            {task.recurrence !== "none" ? <Badge tone="surface">{RECURRENCE_LABELS[task.recurrence]}</Badge> : null}
            {task.completed ? <Badge tone="accent">Done</Badge> : null}
          </div>
        </div>

        {task.description ? <p className="mt-2 text-[11px] leading-relaxed text-muted">{task.description}</p> : null}

        <TaskTagList tagIds={task.tagIds} tags={tags} className="mt-2" />

        {checklist.total > 0 ? (
          <div className="mt-2">
            <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
              <span>Checklist</span>
              <span>{checklist.completed}/{checklist.total} // {checklist.percent}%</span>
            </div>
            <PixelProgress
              className="mt-1"
              value={checklist.percent}
              label={`Checklist progress for ${task.title}`}
            />
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="quiet" onClick={() => void toggleTask(task.id)}>
            {task.completed ? "Restore" : "Complete"}
          </Button>
          <Button variant="quiet" onClick={() => openEditTask(task)}>
            Edit
          </Button>
          {task.projectId ? (
            <Button variant="quiet" onClick={() => navigateToProject(task.projectId!)}>
              Open project
            </Button>
          ) : null}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module // calendar"
        title="Calendar"
        description="Schedule tasks by due date, review deadlines, and keep project work visible across month, week, and day views."
        action={
          <Button variant="primary" onClick={() => openNewTask(selectedDate)}>
            <Plus size={15} aria-hidden="true" />
            Add task
          </Button>
        }
      />

      <Panel className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b-[3px] border-line bg-surface-2 px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="quiet" onClick={() => (view === "week" ? moveWeek(-1) : moveMonth(-1))} aria-label="Previous period">
              <ChevronLeft size={14} aria-hidden="true" />
              Prev
            </Button>
            <Button variant="secondary" onClick={goToday}>Today</Button>
            <Button variant="quiet" onClick={() => (view === "week" ? moveWeek(1) : moveMonth(1))} aria-label="Next period">
              Next
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
          </div>

          <div className="text-left lg:text-center">
            <p className="section-label">Schedule</p>
            <h2 className="mt-1 font-display text-[18px] uppercase leading-none sm:text-[22px]">
              {view === "week"
                ? `Week of ${formatDateKey(weekDays[0], { month: "short", day: "2-digit", year: "numeric" })}`
                : formatMonthLabel(monthCursor.year, monthCursor.monthIndex)}
            </h2>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Calendar view">
            {VIEW_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setView(option.id)}
                aria-pressed={view === option.id}
                className={cn(
                  "border-[3px] border-line px-3 py-2 font-display text-[9px] uppercase tracking-[0.06em]",
                  view === option.id ? "bg-accent text-ink" : "bg-page text-muted hover:bg-surface-2",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <label className="block">
              <span className="section-label">Status</span>
              <select
                value={filters.status}
                onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value as CalendarStatusFilter }))}
                className="mt-2 w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px] uppercase"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="section-label">Priority</span>
              <select
                value={filters.priority}
                onChange={(event) => setFilters((current) => ({ ...current, priority: event.target.value as CalendarFilters["priority"] }))}
                className="mt-2 w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px] uppercase"
              >
                <option value="all">All priorities</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>

            <label className="block">
              <span className="section-label">Project</span>
              <select
                value={filters.projectId}
                onChange={(event) => setFilters((current) => ({ ...current, projectId: event.target.value }))}
                className="mt-2 w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px] uppercase"
              >
                <option value="all">All projects</option>
                <option value="standalone">Standalone</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>{project.name}</option>
                ))}
              </select>
            </label>
          </div>

          <TagFilter
            tags={tags}
            selectedTagIds={filters.tagIds}
            onChange={(tagIds) => setFilters((current) => ({ ...current, tagIds }))}
          />

          {view !== "day" ? (
            <div className="overflow-x-auto">
              <div className="min-w-[640px]">
                <div className="grid grid-cols-7 gap-2">
                  {WEEKDAY_LABELS.map((label) => (
                    <div key={label} className="border-[3px] border-line bg-surface-2 px-2 py-2 text-center font-display text-[9px] uppercase tracking-[0.08em] text-muted">
                      {label}
                    </div>
                  ))}
                </div>

                <div className={cn("mt-2 grid gap-2", view === "month" ? "grid-cols-7" : "grid-cols-7")}>
                  {(view === "month" ? monthDays.map(toDateKey) : weekDays).map((dateKey) => {
                    const dayTasks = tasksForDate(scheduledTasks, dateKey);
                    const date = new Date(`${dateKey}T00:00:00`);
                    const inMonth = date.getMonth() === monthCursor.monthIndex;
                    const isToday = dateKey === today;
                    const isSelected = dateKey === selectedDate;

                    return (
                      <button
                        key={dateKey}
                        type="button"
                        onClick={() => onSelectDate(dateKey)}
                        className={cn(
                          "min-h-[112px] border-[3px] border-line p-2 text-left align-top transition-colors",
                          inMonth || view === "week" ? "bg-page" : "bg-surface-2/60 text-muted",
                          isSelected && "outline outline-2 outline-accent outline-offset-[-2px]",
                          isToday && "bg-accent/10",
                        )}
                        aria-pressed={isSelected}
                        aria-label={`Select ${formatDateKey(dateKey)}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={cn("font-display text-[10px] uppercase", isToday ? "text-accent" : "text-muted")}>
                            {date.getDate()}
                          </span>
                          {dayTasks.length > 0 ? (
                            <span className="border-2 border-line bg-surface px-1.5 py-0.5 font-mono text-[8px] uppercase text-muted">
                              {dayTasks.length}
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-2 space-y-1">
                          {dayTasks.slice(0, view === "month" ? 2 : 3).map((task) => (
                            <div key={task.id} className={cn("truncate border border-line px-1 py-1 font-mono text-[8px] uppercase", task.completed ? "bg-surface-2 text-muted line-through" : "bg-surface")}>
                              {task.title}
                            </div>
                          ))}
                          {dayTasks.length > (view === "month" ? 2 : 3) ? (
                            <p className="font-mono text-[8px] uppercase text-muted">+{dayTasks.length - (view === "month" ? 2 : 3)} more</p>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="border-[3px] border-line bg-surface-2 px-4 py-3">
              <p className="font-display text-[11px] uppercase">Selected day</p>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.04em] text-muted">{formatDateKey(selectedDate, { weekday: "long", month: "long", day: "2-digit", year: "numeric" })}</p>
            </div>
          )}
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.75fr)] xl:items-start">
        <Panel className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-line bg-surface-2 px-4 py-3.5 sm:px-5">
            <div>
              <p className="section-label">Daily agenda</p>
              <h2 className="mt-1 font-display text-xl uppercase leading-none sm:text-2xl">
                {formatDateKey(selectedDate, { month: "long", day: "2-digit" })}
              </h2>
            </div>
            <Button variant="quiet" onClick={() => openNewTask(selectedDate)}>
              <Plus size={14} aria-hidden="true" />
              Add for this day
            </Button>
          </div>

          <div className="space-y-3 p-4 sm:p-5">
            {selectedDayTasks.length > 0 ? (
              selectedDayTasks.map(renderTaskRow)
            ) : (
              <div className="border-[3px] border-line bg-page px-4 py-8 text-center">
                <CalendarDays size={20} className="mx-auto text-muted" aria-hidden="true" />
                <p className="mt-3 font-display text-[12px] uppercase leading-tight text-muted">No tasks scheduled // this day is clear</p>
                <p className="mt-2 text-[11px] text-muted">Add a task or set a due date from an existing task.</p>
              </div>
            )}
          </div>
        </Panel>

        <Panel className="overflow-hidden">
          <div className="border-b-[3px] border-line bg-surface-2 px-4 py-3.5 sm:px-5">
            <p className="section-label">Deadlines</p>
            <h2 className="mt-1 font-display text-xl uppercase leading-none sm:text-2xl">Upcoming</h2>
          </div>
          <div className="space-y-4 p-4 sm:p-5">
            <div>
              <p className="font-display text-[9px] uppercase tracking-[0.08em] text-orange">Overdue</p>
              <div className="mt-2 space-y-2">
                {overdue.length > 0 ? overdue.slice(0, 4).map((task) => (
                  <button key={task.id} type="button" onClick={() => onSelectDate(task.dueDate!)} className="flex w-full items-center justify-between gap-2 border-[2px] border-line bg-page px-3 py-2 text-left">
                    <span className="truncate font-mono text-[10px] uppercase">{task.title}</span>
                    <span className="shrink-0 font-mono text-[9px] uppercase text-orange">{formatDueLabel(task)}</span>
                  </button>
                )) : <p className="text-[11px] text-muted">No overdue tasks.</p>}
              </div>
            </div>

            <div className="border-t-[3px] border-line pt-4">
              <p className="font-display text-[9px] uppercase tracking-[0.08em] text-accent">Due today</p>
              <div className="mt-2 space-y-2">
                {dueToday.length > 0 ? dueToday.slice(0, 4).map((task) => (
                  <button key={task.id} type="button" onClick={() => onSelectDate(task.dueDate!)} className="flex w-full items-center justify-between gap-2 border-[2px] border-line bg-page px-3 py-2 text-left">
                    <span className="truncate font-mono text-[10px] uppercase">{task.title}</span>
                    <span className="shrink-0 font-mono text-[9px] uppercase text-muted">{formatDueLabel(task)}</span>
                  </button>
                )) : <p className="text-[11px] text-muted">No tasks due today.</p>}
              </div>
            </div>

            <div className="border-t-[3px] border-line pt-4">
              <p className="font-display text-[9px] uppercase tracking-[0.08em] text-muted">Due soon</p>
              <div className="mt-2 space-y-2">
                {upcoming.length > 0 ? upcoming.slice(0, 5).map((task) => (
                  <button key={task.id} type="button" onClick={() => onSelectDate(task.dueDate!)} className="flex w-full items-center justify-between gap-2 border-[2px] border-line bg-page px-3 py-2 text-left">
                    <span className="truncate font-mono text-[10px] uppercase">{task.title}</span>
                    <span className="shrink-0 font-mono text-[9px] uppercase text-muted">{formatDueLabel(task)}</span>
                  </button>
                )) : <p className="text-[11px] text-muted">No upcoming deadlines.</p>}
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {formOpen || editingTask ? (
        <TaskForm
          key={editingTask?.id ?? "new-task"}
          task={editingTask}
          submitLabel={editingTask ? "Save task" : "Add task"}
          initialDueDate={selectedDate}
          availableTags={tags}
          onSubmit={handleSubmit}
          onCancel={() => {
            setFormOpen(false);
            setEditingTaskId(null);
          }}
        />
      ) : null}
    </div>
  );
}
