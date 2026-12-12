import { NAV_ITEMS } from "../../config/navigation";
import { cn } from "../../lib/cn";
import type { PageId } from "../../types";

interface BottomNavProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
}

export function BottomNav({ currentPage, onNavigate }: BottomNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t-[3px] border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className={cn("grid", NAV_ITEMS.length === 6 ? "grid-cols-6" : "grid-cols-5")}>
        {NAV_ITEMS.map((item) => {
          const isActive = currentPage === item.id;
          const Icon = item.icon;

          return (
            <li key={item.id} className="border-l-[3px] border-line first:border-l-0">
              <button
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => onNavigate(item.id)}
                className={cn(
                  "relative flex min-h-[62px] w-full touch-manipulation flex-col items-center justify-center gap-1.5 px-0.5 py-2",
                  "font-mono text-[9px] font-semibold uppercase leading-none tracking-[0.02em]",
                  "transition-colors duration-100",
                  isActive
                    ? "bg-accent text-ink"
                    : "bg-surface text-muted hover:bg-surface-2 hover:text-fg active:bg-surface-2",
                )}
              >
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 top-0 h-[3px] bg-ink"
                  />
                ) : null}
                <Icon
                  size={19}
                  strokeWidth={isActive ? 2.6 : 2}
                  aria-hidden="true"
                />
                <span className="max-w-full truncate">{item.shortLabel}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
