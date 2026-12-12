import {
  CalendarDays,
  FolderKanban,
  House,
  ListTodo,
  Settings,
  User,
  type LucideIcon,
} from "lucide-react";
import type { PageId } from "../types";

export interface NavigationItem {
  id: PageId;
  label: string;
  shortLabel: string;
  crtPath: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavigationItem[] = [
  { id: "home", label: "Home", shortLabel: "Home", crtPath: "~/home", icon: House },
  { id: "tasks", label: "My Tasks", shortLabel: "Tasks", crtPath: "~/tasks", icon: ListTodo },
  {
    id: "projects",
    label: "Projects",
    shortLabel: "Projects",
    crtPath: "~/projects",
    icon: FolderKanban,
  },
  {
    id: "calendar",
    label: "Calendar",
    shortLabel: "Calendar",
    crtPath: "~/calendar",
    icon: CalendarDays,
  },
  {
    id: "profile",
    label: "Profile",
    shortLabel: "Profile",
    crtPath: "~/profile",
    icon: User,
  },
  {
    id: "settings",
    label: "Settings",
    shortLabel: "Settings",
    crtPath: "~/settings",
    icon: Settings,
  },
];

export const NAV_ITEMS_BY_ID = Object.fromEntries(
  NAV_ITEMS.map((item) => [item.id, item]),
) as Record<PageId, NavigationItem>;

export function isPageId(value: string): value is PageId {
  return value in NAV_ITEMS_BY_ID;
}
