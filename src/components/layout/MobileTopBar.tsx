import { Logo } from "../ui/Logo";
import { ThemeToggle } from "../ui/ThemeToggle";

export function MobileTopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-[calc(66px+env(safe-area-inset-top))] items-center justify-between gap-3 border-b-[3px] border-line bg-surface px-3 pt-[env(safe-area-inset-top)] sm:px-5 lg:hidden">
      <Logo compact />
      <div className="flex items-center gap-2">
        <span className="hidden items-center gap-1.5 border-2 border-line bg-page px-2 py-1.5 font-display text-[8px] uppercase leading-none tracking-wider min-[390px]:inline-flex">
          <span aria-hidden="true" className="pixel-status-led" />
          Local
        </span>
        <ThemeToggle compact />
      </div>
    </header>
  );
}
