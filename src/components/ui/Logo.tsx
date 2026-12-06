import { cn } from "../../lib/cn";

export function PixelMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex h-10 w-10 shrink-0 items-center justify-center border-[3px] border-line bg-accent text-ink shadow-[3px_3px_0_var(--pt-shadow)]",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-[22px] w-[22px]"
        shapeRendering="crispEdges"
        focusable="false"
      >
        <g fill="currentColor">
          <rect x="3" y="11" width="4" height="4" />
          <rect x="7" y="15" width="4" height="4" />
          <rect x="11" y="11" width="4" height="4" />
          <rect x="15" y="7" width="4" height="4" />
          <rect x="19" y="3" width="2" height="4" />
        </g>
      </svg>
      <span className="absolute right-[3px] top-[3px] h-1 w-1 bg-orange" />
    </span>
  );
}

interface LogoProps {
  compact?: boolean;
  className?: string;
}

export function Logo({ className, compact = false }: LogoProps) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <PixelMark className={compact ? "h-9 w-9" : "h-10 w-10"} />
      <div className="min-w-0">
        <p className="whitespace-nowrap font-pixel text-[11px] leading-[1.5] tracking-[0.01em] sm:text-xs">
          PIXEL<span className="text-inherit">TASKS</span>
          <span aria-hidden="true" className="ml-1 inline-block h-2 w-2 bg-accent align-[0.08em]" />
        </p>
        {!compact ? (
          <p className="mt-1.5 truncate font-display text-[8px] uppercase tracking-[0.14em] text-muted">
            Task system // CRT-84
          </p>
        ) : null}
      </div>
    </div>
  );
}
