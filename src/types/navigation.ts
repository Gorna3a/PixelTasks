export type PageId = "home" | "tasks" | "projects" | "calendar" | "settings" | "profile";

export type AuthPageId = "welcome" | "login" | "signup";

export type AppRoute =
  | { kind: "app"; page: PageId; projectId: string | null }
  | { kind: "auth"; page: AuthPageId };
