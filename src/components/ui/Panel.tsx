import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/cn";

type PanelTone = "surface" | "secondary" | "background" | "accent";
type PanelElevation = "default" | "flat" | "deep";

interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  tone?: PanelTone;
  elevation?: PanelElevation;
}

const toneClasses: Record<PanelTone, string> = {
  surface: "bg-surface",
  secondary: "bg-surface-2",
  background: "bg-page",
  accent: "bg-accent text-ink",
};

const elevationClasses: Record<PanelElevation, string> = {
  default: "",
  flat: "pixel-panel--flat",
  deep: "pixel-panel--deep",
};

export function Panel({
  children,
  className,
  elevation = "default",
  tone = "surface",
  ...props
}: PanelProps) {
  return (
    <div
      className={cn(
        "pixel-panel",
        toneClasses[tone],
        elevationClasses[elevation],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
