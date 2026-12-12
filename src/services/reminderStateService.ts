import { appStorage } from "./storage/index.ts";
import type { ReminderState, ReminderStateEntry } from "./reminderService.ts";

const REMINDER_STATE_KEY = "reminder-state";

function normalizeEntry(value: unknown): ReminderStateEntry | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Partial<ReminderStateEntry>;
  if (typeof record.signature !== "string" || record.signature.length === 0) return null;
  if (typeof record.notifiedAt !== "string" || record.notifiedAt.length === 0) return null;
  return { signature: record.signature, notifiedAt: record.notifiedAt };
}

export function normalizeStoredReminderState(stored: unknown): ReminderState {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
    return {};
  }

  const state: ReminderState = {};
  for (const [taskId, entry] of Object.entries(stored)) {
    if (taskId.length === 0) continue;
    const normalized = normalizeEntry(entry);
    if (normalized) state[taskId] = normalized;
  }
  return state;
}

export async function loadReminderState(): Promise<ReminderState> {
  const stored = await appStorage.get<unknown>(REMINDER_STATE_KEY);
  return normalizeStoredReminderState(stored);
}

export async function persistReminderState(state: ReminderState): Promise<void> {
  await appStorage.set<ReminderState>(REMINDER_STATE_KEY, state);
}
