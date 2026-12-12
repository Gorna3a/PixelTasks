import { ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";
import { NAV_ITEMS } from "../../config/navigation";
import { cn } from "../../lib/cn";
import { getCurrentVersion } from "../../services/updateService";
import type { PageId } from "../../types";
import { Logo } from "../ui/Logo";

interface SidebarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
}

export function Sidebar({ currentPage, onNavigate }: SidebarProps) {
  const [version, setVersion] = useState("0.2.4");

  useEffect(() => {
    void getCurrentVersion().then(setVersion).catch(() => {});
  }, []);

  return (
    <aside
      aria-label="Desktop navigation"
      className="sticky top-0 hidden h-screen flex-col border-r-[3px] border-line bg-surface lg:flex"
    >
      <div className="border-b-[3px] border-line px-5 py-[22px]">
        <Logo />
        <div className="mt-4 flex items-center justify-between gap-2 border-t-2 border-line/30 pt-3">
          <span className="section-label text-[9px]">Local task station</span>
          <span className="inline-flex items-center gap-1.5 font-display text-[8px] uppercase tracking-wider text-muted">
            <span aria-hidden="true" className="pixel-status-led" />
            Online
          </span>
        </div>
      </div>

      <nav aria-label="Primary" className="flex flex-1 flex-col overflow-y-auto px-3 py-5">
        <div className="mb-3 flex items-center justify-between px-2">
          <p className="section-label">Command center</p>
          <span className="font-display text-[9px] text-muted">{String(NAV_ITEMS.length).padStart(2, "0")}</span>
        </div>
        <div className="space-y-1.5">
          {NAV_ITEMS.map((item, index) => {
            const isActive = currentPage === item.id;
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                type="button"
                className="pixel-nav-item"
                data-active={isActive}
                aria-current={isActive ? "page" : undefined}
                onClick={() => onNavigate(item.id)}
              >
                <Icon
                  size={17}
                  strokeWidth={2.2}
                  aria-hidden="true"
                  className={cn(isActive ? "text-ink" : "text-current")}
                />
                <span>{item.label}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "ml-auto font-pixel text-[8px]",
                    isActive ? "text-ink" : "text-muted/70",
                  )}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-auto pt-8">
          <div className="relative border-[3px] border-line bg-page p-3 shadow-[3px_3px_0_var(--pt-shadow)]">
            <span
              aria-hidden="true"
              className="absolute -right-[3px] -top-[3px] h-3 w-3 border-b-[3px] border-l-[3px] border-line bg-orange"
            />
            <div className="flex items-center justify-between gap-2">
              <p className="section-label text-[9px]">Build status</p>
              <span className="border-2 border-line bg-yellow px-1 py-0.5 font-display text-[8px] uppercase leading-none text-ink">
                Stage 01
              </span>
            </div>
            <p className="mt-2.5 font-display text-[11px] uppercase leading-tight tracking-wide">
              Shell online
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted">
              Persistence boundary ready. Task engine docked for Stage 2.
            </p>
          </div>
        </div>
      </nav>

      <div className="border-t-[3px] border-line px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-display text-[9px] uppercase tracking-wider text-muted">
            <ArrowUpRight size={12} aria-hidden="true" />
            Local-first
          </p>
          <p className="font-pixel text-[8px] leading-none text-muted">v{version}</p>
        </div>
      </div>
    </aside>
  );
}
