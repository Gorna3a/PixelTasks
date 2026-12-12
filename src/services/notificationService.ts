import { isTauri } from "@tauri-apps/api/core";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import { formatDateKey } from "./dateUtils.ts";
import type { Task } from "../types/index.ts";

export type NotificationPermissionState =
  | "granted"
  | "denied"
  | "default"
  | "unsupported";

function browserNotificationApi(): typeof Notification | null {
  if (typeof window === "undefined" || !("Notification" in window)) return null;
  return window.Notification;
}

export function notificationRuntimeSupported(): boolean {
  return isTauri() || browserNotificationApi() !== null;
}

export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  if (isTauri()) {
    try {
      return (await isPermissionGranted()) ? "granted" : "default";
    } catch {
      return "unsupported";
    }
  }

  const api = browserNotificationApi();
  if (!api) return "unsupported";
  return api.permission;
}

/**
 * Contextual permission request. Called when a reminder is enabled or from the
 * Settings panel; never automatically in the background.
 */
export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (isTauri()) {
    try {
      if (await isPermissionGranted()) return "granted";
      return await requestPermission();
    } catch {
      return "unsupported";
    }
  }

  const api = browserNotificationApi();
  if (!api) return "unsupported";
  try {
    return await api.requestPermission();
  } catch {
    return "unsupported";
  }
}

function reminderBody(task: Task): string {
  if (task.dueDate) {
    return `${task.title} — due ${formatDateKey(task.dueDate, { month: "short", day: "2-digit" })}`;
  }
  return task.title;
}

export async function sendReminderNotification(task: Task): Promise<boolean> {
  const title = "PixelTasks reminder";
  const body = reminderBody(task);

  if (isTauri()) {
    try {
      if (!(await isPermissionGranted())) return false;
      sendNotification({ title, body });
      return true;
    } catch {
      return false;
    }
  }

  const api = browserNotificationApi();
  if (!api || api.permission !== "granted") return false;

  try {
    new api(title, { body });
    return true;
  } catch {
    return false;
  }
}

export async function sendTestNotification(): Promise<boolean> {
  const title = "PixelTasks";
  const body = "Notifications are working. Reminders will appear here.";

  if (isTauri()) {
    try {
      if (!(await isPermissionGranted())) return false;
      sendNotification({ title, body });
      return true;
    } catch {
      return false;
    }
  }

  const api = browserNotificationApi();
  if (!api || api.permission !== "granted") return false;

  try {
    new api(title, { body });
    return true;
  } catch {
    return false;
  }
}
