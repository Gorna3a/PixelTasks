import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

interface SectionHeadingProps {
  kicker: string;
  title: string;
  id?: string;
  action?: ReactNode;
  showLed?: boolean;
  className?: string;
}

export function SectionHeading({
  action,
  className,
  id,
  kicker,
  showLed = true,
  title,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 border-b-[3px] border-line px-4 py-3.5 sm:px-5",
        className,
      )}
    >
      <div>
        <p className="section-label flex items-center gap-2">
          {showLed ? <span aria-hidden="true" className="pixel-status-led" /> : null}
          {kicker}
        </p>
        <h2
          id={id}
          className="mt-1.5 font-display text-xl uppercase leading-none tracking-wide sm:text-2xl"
        >
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}
