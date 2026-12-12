import type { PageId } from "../../types";
import { Logo } from "../ui/Logo";
import { ThemeToggle } from "../ui/ThemeToggle";
import { ProfileTopButton } from "./ProfileTopButton";

interface Props {
  onNavigate: (page: PageId) => void;
}

export function MobileTopBar({ onNavigate }: Props) {
  return (
    <header className="sticky top-0 z-30 flex h-[calc(66px+env(safe-area-inset-top))] items-center justify-between gap-3 border-b-[3px] border-line bg-surface px-3 pt-[env(safe-area-inset-top)] sm:px-5 lg:hidden">
      <Logo compact />
      <div className="flex items-center gap-2">
        <ProfileTopButton compact onNavigate={onNavigate} />
        <ThemeToggle compact />
      </div>
    </header>
  );
}
