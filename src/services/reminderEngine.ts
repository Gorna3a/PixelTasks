import type { Task } from "../types/index.ts";
import {
  evaluateReminders,
  markReminderNotified,
  reconcileReminderState,
  reminderSignature,
  REMINDER_TICK_MS,
  type ReminderState,
} from "./reminderService.ts";

const RETRY_DELAY_MS = 5 * 60 * 1000;

export interface ReminderEngineDeps {
  notify: (task: Task) => Promise<boolean>;
  persistState: (state: ReminderState) => Promise<void>;
  now?: () => Date;
  graceMs?: number;
}

/**
 * Single in-app reminder scheduler. It only reads reminder configuration and
 * keeps notification dedupe state in a separate storage key, so ordinary task
 * edits never fight with scheduler writes.
 */
export class ReminderEngine {
  private readonly deps: ReminderEngineDeps;
  private tasks: Task[] = [];
  private state: ReminderState = {};
  private timer: ReturnType<typeof setTimeout> | null = null;
  private stopped = true;
  private ticking = false;
  private readonly handled = new Set<string>();
  private readonly retryAt = new Map<string, number>();

  constructor(deps: ReminderEngineDeps) {
    this.deps = deps;
  }

  private now(): Date {
    return this.deps.now ? this.deps.now() : new Date();
  }

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    void this.tick();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  update(tasks: Task[], state: ReminderState): void {
    if (this.stopped) {
      this.tasks = tasks;
      this.state = reconcileReminderState(state, tasks);
      return;
    }

    const reconciled = reconcileReminderState(state, tasks);
    const stateChanged = reconciled !== state;
    this.tasks = tasks;
    this.state = reconciled;
    if (stateChanged) void this.persist();
    void this.tick();
  }

  checkNow(): void {
    void this.tick();
  }

  private async persist(): Promise<void> {
    try {
      await this.deps.persistState(this.state);
    } catch {
      // Keep the in-memory state; the next successful write catches up.
    }
  }

  private keyFor(task: Task): string {
    return `${task.id}|${reminderSignature(task) ?? ""}`;
  }

  private async tick(): Promise<void> {
    if (this.stopped || this.ticking) return;
    this.ticking = true;

    try {
      const now = this.now();
      const evaluations = evaluateReminders(
        this.tasks,
        this.state,
        now,
        this.deps.graceMs,
      );
      let stateChanged = false;

      for (const evaluation of evaluations) {
        if (evaluation.status !== "due" && evaluation.status !== "stale") continue;

        const key = this.keyFor(evaluation.task);
        if (this.handled.has(key)) continue;

        if (evaluation.status === "stale") {
          // Too old to be useful after a restart: mark it handled quietly.
          this.handled.add(key);
          this.state = markReminderNotified(this.state, evaluation.task, now.toISOString());
          stateChanged = true;
          continue;
        }

        const retry = this.retryAt.get(key);
        if (retry !== undefined && now.getTime() < retry) continue;

        let delivered = false;
        try {
          delivered = await this.deps.notify(evaluation.task);
        } catch {
          delivered = false;
        }

        if (delivered) {
          this.handled.add(key);
          this.state = markReminderNotified(this.state, evaluation.task, now.toISOString());
          stateChanged = true;
        } else {
          this.retryAt.set(key, now.getTime() + RETRY_DELAY_MS);
        }
      }

      if (stateChanged) await this.persist();
    } finally {
      this.ticking = false;
      this.schedule();
    }
  }

  private schedule(): void {
    if (this.stopped) return;
    if (this.timer !== null) clearTimeout(this.timer);

    const now = this.now();
    const upcoming = evaluateReminders(
      this.tasks,
      this.state,
      now,
      this.deps.graceMs,
    )
      .filter((evaluation) => evaluation.status === "upcoming")
      .map((evaluation) => evaluation.reminderAt.getTime());

    const next = upcoming.length > 0 ? Math.min(...upcoming) : null;
    const delay =
      next === null
        ? REMINDER_TICK_MS
        : Math.max(250, Math.min(next - now.getTime(), REMINDER_TICK_MS));

    this.timer = setTimeout(() => {
      this.timer = null;
      void this.tick();
    }, delay);
  }
}
