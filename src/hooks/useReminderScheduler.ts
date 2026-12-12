import { useEffect } from "react";
import { ReminderEngine } from "../services/reminderEngine";
import { loadReminderState, persistReminderState } from "../services/reminderStateService";
import { sendReminderNotification } from "../services/notificationService";
import { loadTasks, TASKS_CHANGED_EVENT } from "../services/taskService";

const RESYNC_INTERVAL_MS = 5 * 60 * 1000;

/**
 * One scheduler for the whole app. Task mutations dispatch TASKS_CHANGED_EVENT,
 * so edits, completions, deletions and new recurring occurrences reschedule or
 * cancel reminders without any page needing to know about notifications.
 */
export function useReminderScheduler() {
  useEffect(() => {
    let cancelled = false;
    const engine = new ReminderEngine({
      notify: sendReminderNotification,
      persistState: persistReminderState,
    });
    engine.start();

    const refresh = async () => {
      try {
        const [tasks, state] = await Promise.all([loadTasks(), loadReminderState()]);
        if (!cancelled) engine.update(tasks, state);
      } catch {
        // Storage may still be initializing. The next event/resync retries.
      }
    };

    void refresh();

    const handleTasksChanged = () => {
      void refresh();
    };
    const handleFocus = () => {
      if (document.visibilityState !== "hidden") engine.checkNow();
    };

    window.addEventListener(TASKS_CHANGED_EVENT, handleTasksChanged);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);
    const resync = window.setInterval(() => void refresh(), RESYNC_INTERVAL_MS);

    return () => {
      cancelled = true;
      engine.stop();
      window.removeEventListener(TASKS_CHANGED_EVENT, handleTasksChanged);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
      window.clearInterval(resync);
    };
  }, []);
}
