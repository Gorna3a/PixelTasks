import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../hooks/useTheme";
import { cn } from "../../lib/cn";
import { IconButton } from "./IconButton";

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export function ThemeToggle({ className, compact = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const nextTheme = theme === "light" ? "dark" : "light";
  const label = `Switch to ${nextTheme} theme`;
  const Icon = theme === "light" ? Moon : Sun;

  if (compact) {
    return (
      <IconButton label={label} className={className} onClick={toggleTheme}>
        <Icon size={17} strokeWidth={2.4} aria-hidden="true" />
      </IconButton>
    );
  }

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={theme === "dark"}
      title={label}
      onClick={toggleTheme}
      className={cn("pixel-button pixel-button--quiet gap-2", className)}
    >
      <Icon size={15} strokeWidth={2.4} aria-hidden="true" />
      <span>{theme === "light" ? "DARK" : "LIGHT"}</span>
    </button>
  );
}
