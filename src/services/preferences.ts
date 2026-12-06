import type { Theme } from "../types";
import { appStorage } from "./storage";

const THEME_KEY = "preferences.theme";

export async function readThemePreference(): Promise<Theme | null> {
  const value = await appStorage.get<string>(THEME_KEY);
  return value === "light" || value === "dark" ? value : null;
}

export async function writeThemePreference(theme: Theme): Promise<void> {
  await appStorage.set(THEME_KEY, theme);
}
