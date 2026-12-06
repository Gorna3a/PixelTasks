import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}

export function PageHeader({ action, description, eyebrow, title }: PageHeaderProps) {
  return (
    <header className="mb-5 flex flex-col gap-4 border-b-[3px] border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="section-label flex items-center gap-2">
          <span aria-hidden="true" className="pixel-status-led" />
          {eyebrow}
        </p>
        <h1 className="mt-2 font-display text-[clamp(2rem,5vw,3.2rem)] uppercase leading-[0.95] tracking-[0.01em]">
          {title}
        </h1>
        <p className="mt-2 max-w-[64ch] text-[12px] leading-relaxed text-muted sm:text-sm">
          {description}
        </p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
