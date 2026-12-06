import { useCallback, useEffect, useState } from "react";
import { isPageId, NAV_ITEMS_BY_ID } from "../config/navigation";
import type { PageId } from "../types";

interface Route {
  page: PageId;
  projectId: string | null;
}

function readRouteFromHash(): Route {
  const candidate = window.location.hash.replace(/^#\/?/, "");
  const segments = candidate.split("/").filter((segment) => segment.length > 0);
  const page = isPageId(segments[0] ?? "") ? (segments[0] as PageId) : "home";
  const projectId = page === "projects" && segments[1] ? segments[1] : null;

  return { page, projectId };
}

export function useNavigation() {
  const [route, setRoute] = useState<Route>(readRouteFromHash);

  useEffect(() => {
    const syncWithHash = () => setRoute(readRouteFromHash());
    window.addEventListener("hashchange", syncWithHash);
    return () => window.removeEventListener("hashchange", syncWithHash);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `${NAV_ITEMS_BY_ID[route.page].label} // PixelTasks`;
  }, [route.page]);

  const navigate = useCallback((page: PageId) => {
    const nextHash = `#/${page}`;
    if (window.location.hash === nextHash) {
      setRoute({ page, projectId: null });
      return;
    }
    window.location.hash = nextHash;
  }, []);

  const navigateToProject = useCallback((projectId: string) => {
    window.location.hash = `#/projects/${projectId}`;
  }, []);

  return { activePage: route.page, projectId: route.projectId, navigate, navigateToProject };
}
