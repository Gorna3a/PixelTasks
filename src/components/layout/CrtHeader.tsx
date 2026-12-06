import { NAV_ITEMS_BY_ID } from "../../config/navigation";
import type { PageId } from "../../types";
import { ThemeToggle } from "../ui/ThemeToggle";

interface CrtHeaderProps {
  currentPage: PageId;
}

export function CrtHeader({ currentPage }: CrtHeaderProps) {
  const page = NAV_ITEMS_BY_ID[currentPage];

  return (
    <header className="sticky top-0 z-30 hidden h-[52px] items-center gap-3 border-b-[3px] border-line bg-surface px-4 lg:flex">
      <div aria-hidden="true" className="flex items-center gap-1.5 pr-1">
        <span className="h-2.5 w-2.5 border-2 border-line bg-yellow" />
        <span className="h-2.5 w-2.5 border-2 border-line bg-orange" />
        <span className="h-2.5 w-2.5 border-2 border-line bg-accent" />
      </div>

      <p className="font-pixel text-[9px] uppercase leading-none">Pixeltasks.exe</p>

      <div
        aria-hidden="true"
        className="hidden h-4 w-px bg-line/30 sm:block"
      />

      <p className="hidden min-w-0 items-center gap-1.5 truncate font-display text-[10px] uppercase tracking-[0.06em] text-muted sm:flex">
        <span>crt@local</span>
        <span className="text-line/50">:</span>
        <span className="text-fg">{page.crtPath}</span>
        <span aria-hidden="true" className="ml-1 inline-block h-2.5 w-1.5 animate-pulse bg-accent" />
      </p>

      <div className="ml-auto flex shrink-0 items-center gap-3">
        <div className="hidden items-center gap-2 font-display text-[9px] uppercase tracking-wider text-muted xl:flex">
          <span aria-hidden="true" className="pixel-status-led" />
          Sys.online
        </div>
        <span className="hidden border-2 border-line bg-page px-2 py-1 font-display text-[9px] uppercase leading-none tracking-wider md:inline-block">
          Stage 01
        </span>
        <ThemeToggle className="min-h-[32px] px-2 py-1 text-[10px]" />
      </div>
    </header>
  );
}
