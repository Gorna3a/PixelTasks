import { CheckCheck, ListFilter, LoaderCircle, type LucideIcon } from "lucide-react";
import { cn } from "../../lib/cn";
import type { TaskStat } from "../../types";

interface StatCardProps {
  stat: TaskStat;
}

const icons: Record<string, LucideIcon> = {
  total: ListFilter,
  pending: LoaderCircle,
  done: CheckCheck,
};

const toneClasses: Record<TaskStat["tone"], { block: string; icon: string; mark: string }> = {
  accent: { block: "bg-accent", icon: "text-ink", mark: "bg-accent" },
  orange: { block: "bg-orange", icon: "text-ink", mark: "bg-orange" },
  yellow: { block: "bg-yellow", icon: "text-ink", mark: "bg-yellow" },
};

export function StatCard({ stat }: StatCardProps) {
  const Icon = icons[stat.id] ?? ListFilter;
  const tone = toneClasses[stat.tone];
  const filledSegments = Math.max(0, Math.min(6, Math.round((stat.ratio ?? 0) * 6)));

  return (
    <article className="pixel-panel flex min-w-0 flex-col p-3 sm:p-4 xl:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="section-label max-w-[11ch] text-[8px] leading-[1.5] sm:max-w-none sm:text-[10px]">
          {stat.label}
        </p>
        <span
          aria-hidden="true"
          className={cn(
            "hidden h-8 w-8 shrink-0 items-center justify-center border-[3px] border-line sm:flex",
            tone.block,
            tone.icon,
          )}
        >
          <Icon size={17} strokeWidth={2.6} />
        </span>
        <span
          aria-hidden="true"
          className={cn("h-3 w-3 shrink-0 border-2 border-line sm:hidden", tone.mark)}
        />
      </div>

      <div className="mt-3 flex items-end justify-between gap-2 sm:mt-4">
        <p className="font-pixel text-[22px] leading-none tracking-tight sm:text-[28px] xl:text-[32px]">
          {String(stat.value).padStart(2, "0")}
        </p>
        <span className="hidden border-2 border-line bg-page px-1.5 py-1 font-display text-[8px] uppercase leading-none tracking-wider text-muted sm:inline-block">
          {stat.note}
        </span>
      </div>

      <div aria-hidden="true" className="mt-3 flex gap-1 sm:mt-4">
        {Array.from({ length: 6 }, (_, index) => (
          <span
            key={index}
            className={cn(
              "h-1 flex-1",
              index < filledSegments ? tone.mark : "bg-surface-2",
            )}
          />
        ))}
      </div>
    </article>
  );
}
