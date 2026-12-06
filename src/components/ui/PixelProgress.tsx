import { cn } from "../../lib/cn";

type ProgressTone = "accent" | "orange" | "yellow";

interface PixelProgressProps {
  value: number;
  label: string;
  tone?: ProgressTone;
  className?: string;
}

const toneClasses: Record<ProgressTone, string> = {
  accent: "bg-accent",
  orange: "bg-orange",
  yellow: "bg-yellow",
};

export function PixelProgress({
  className,
  label,
  tone = "accent",
  value,
}: PixelProgressProps) {
  const safeValue = Math.min(100, Math.max(0, value));
  const filledSegments = Math.round(safeValue / 10);

  return (
    <div
      className={cn("pixel-progress", className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={safeValue}
    >
      {Array.from({ length: 10 }, (_, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={index < filledSegments ? toneClasses[tone] : "bg-surface-2"}
        />
      ))}
    </div>
  );
}
