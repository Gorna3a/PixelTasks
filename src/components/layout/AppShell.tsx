import type { ReactNode } from "react";
import type { PageId } from "../../types";
import { BottomNav } from "./BottomNav";
import { CrtHeader } from "./CrtHeader";
import { MobileTopBar } from "./MobileTopBar";
import { Sidebar } from "./Sidebar";

interface AppShellProps {
  children: ReactNode;
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
}

export function AppShell({ children, currentPage, onNavigate }: AppShellProps) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <a
        href="#main-content"
        className="sr-only fixed left-3 top-3 z-[90] focus:not-sr-only focus:border-[3px] focus:border-line focus:bg-accent focus:px-3 focus:py-2 focus:font-display focus:text-xs focus:text-ink focus:uppercase"
      >
        Skip to content
      </a>

      <Sidebar currentPage={currentPage} onNavigate={onNavigate} />

      <div className="flex min-h-screen min-w-0 flex-col">
        <MobileTopBar onNavigate={onNavigate} />
        <CrtHeader currentPage={currentPage} onNavigate={onNavigate} />

        <div className="flex flex-1 flex-col pb-[calc(74px+env(safe-area-inset-bottom))] lg:pb-0">
          <main
            id="main-content"
            className="mx-auto w-full max-w-[1500px] flex-1 px-3 py-4 sm:px-5 sm:py-6 lg:px-7 lg:py-7 xl:px-9"
          >
            {children}
          </main>

          <footer className="hidden border-t-[3px] border-line px-7 py-3 lg:block">
            <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-2 font-display text-[9px] uppercase tracking-[0.08em] text-muted">
              <span>PixelTasks // local task station</span>
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="pixel-status-led" />
                Local mode // ready
              </span>
            </div>
          </footer>
        </div>

        <BottomNav currentPage={currentPage} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
