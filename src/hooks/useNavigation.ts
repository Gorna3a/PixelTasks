import { useCallback, useEffect, useState } from "react";
import { isPageId, NAV_ITEMS_BY_ID } from "../config/navigation";
import type { AppRoute, AuthPageId, PageId } from "../types";

const AUTH_PAGES = new Set<AuthPageId>(["welcome", "login", "signup"]);

function isAuthPageId(value: string): value is AuthPageId {
  return AUTH_PAGES.has(value as AuthPageId);
}

function readRouteFromHash(): AppRoute {
  const candidate = window.location.hash.replace(/^#\/?/, "");
  const segments = candidate.split("/").filter((segment) => segment.length > 0);
  const first = segments[0] ?? "home";

  if (isAuthPageId(first)) {
    return { kind: "auth", page: first };
  }

  const page = isPageId(first) ? (first as PageId) : "home";
  const projectId = page === "projects" && segments[1] ? segments[1] : null;
  return { kind: "app", page, projectId };
}

export function useNavigation() {
  const [route, setRoute] = useState<AppRoute>(readRouteFromHash);

  useEffect(() => {
    const syncWithHash = () => setRoute(readRouteFromHash());
    window.addEventListener("hashchange", syncWithHash);
    return () => window.removeEventListener("hashchange", syncWithHash);
  }, []);

  useEffect(() => {
    if (route.kind === "app") {
      window.scrollTo(0, 0);
      document.title = `${NAV_ITEMS_BY_ID[route.page].label} // PixelTasks`;
    } else {
      const label = route.page === "welcome" ? "Welcome" : route.page === "login" ? "Sign in" : "Create account";
      window.scrollTo(0, 0);
      document.title = `${label} // PixelTasks`;
    }
  }, [route]);

  const navigate = useCallback((page: PageId) => {
    const nextHash = `#/${page}`;
    if (window.location.hash === nextHash) {
      setRoute({ kind: "app", page, projectId: null });
      return;
    }
    window.location.hash = nextHash;
  }, []);

  const navigateToAuth = useCallback((page: AuthPageId) => {
    const nextHash = `#/${page}`;
    if (window.location.hash === nextHash) {
      setRoute({ kind: "auth", page });
      return;
    }
    window.location.hash = nextHash;
  }, []);

  const navigateToProject = useCallback((projectId: string) => {
    window.location.hash = `#/projects/${projectId}`;
  }, []);

  return { route, navigate, navigateToAuth, navigateToProject };
}
