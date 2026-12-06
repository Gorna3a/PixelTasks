import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export type BadgeTone = "accent" | "orange" | "yellow" | "surface" | "outline";

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  accent: "border-line bg-accent text-ink",
  orange: "border-line bg-orange text-ink",
  yellow: "border-line bg-yellow text-ink",
  surface: "border-line bg-surface-2 text-fg",
  outline: "border-line bg-transparent text-muted",
};

export function Badge({ children, tone = "surface", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 border-2 px-1.5 py-0.5 font-display text-[9px] uppercase leading-[1.4] tracking-[0.06em]",
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
