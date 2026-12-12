import { User } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import type { PageId } from "../../types";

interface Props {
  compact?: boolean;
  onNavigate: (page: PageId) => void;
}

export function ProfileTopButton({ compact, onNavigate }: Props) {
  const { user } = useAuth();
  const label = user?.displayName || user?.email || "Local";
  const initial = (label.trim()[0] || "L").toUpperCase();

  return (
    <button
      type="button"
      onClick={() => onNavigate("profile")}
      className={compact
        ? "inline-flex min-h-[32px] items-center gap-2 border-2 border-line bg-page px-2 py-1 font-display text-[8px] uppercase tracking-wider"
        : "inline-flex min-h-[32px] items-center gap-2 border-2 border-line bg-page px-2 py-1 font-display text-[9px] uppercase tracking-wider"}
      aria-label="Open profile"
      title={label}
    >
      <span className="flex h-5 w-5 items-center justify-center border-2 border-line bg-surface text-[9px] font-pixel">
        {user ? initial : <User size={11} aria-hidden="true" />}
      </span>
      <span className="max-w-[120px] truncate">{user ? label : "Local"}</span>
    </button>
  );
}
