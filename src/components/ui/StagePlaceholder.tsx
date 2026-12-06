import { ArrowLeft, type LucideIcon } from "lucide-react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { PageHeader } from "./PageHeader";
import { Panel } from "./Panel";
import { SectionHeading } from "./SectionHeading";

interface StagePlaceholderProps {
  eyebrow: string;
  title: string;
  description: string;
  icon: LucideIcon;
  message: string;
  plannedFeatures: string[];
  onBack: () => void;
}

export function StagePlaceholder({
  description,
  eyebrow,
  icon: Icon,
  message,
  onBack,
  plannedFeatures,
  title,
}: StagePlaceholderProps) {
  return (
    <div>
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        action={<Badge tone="orange">Stage 02</Badge>}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <Panel className="overflow-hidden">
          <div className="flex flex-col items-center px-5 py-10 text-center sm:px-8 sm:py-14">
            <div className="pixel-crt-screen p-5">
              <Icon
                size={44}
                strokeWidth={1.5}
                className="text-accent"
                aria-hidden="true"
              />
            </div>
            <Badge tone="surface" className="mt-5">
              Module docked
            </Badge>
            <h2 className="mt-4 max-w-[22ch] font-display text-[24px] uppercase leading-[1.05] tracking-wide sm:text-[30px]">
              The engine arrives in Stage 02.
            </h2>
            <p className="mt-3 max-w-[48ch] text-[12px] leading-relaxed text-muted sm:text-sm">
              {message}
            </p>
            <Button variant="primary" onClick={onBack} className="mt-6">
              <ArrowLeft size={15} aria-hidden="true" />
              Back to dashboard
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t-[3px] border-line bg-surface-2 px-4 py-2.5 font-display text-[8px] uppercase tracking-[0.08em] text-muted sm:px-5">
            <span>Stage 01 // intentionally read-only</span>
            <span>No task data created</span>
          </div>
        </Panel>

        <Panel className="overflow-hidden">
          <SectionHeading kicker="Next build" title="Planned" showLed={false} />
          <ol>
            {plannedFeatures.map((feature, index) => (
              <li
                key={feature}
                className="flex gap-3 border-t-[3px] border-line px-4 py-3.5 first:border-t-0"
              >
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 shrink-0 items-center justify-center border-2 border-line bg-page font-display text-[9px] leading-none text-muted"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="text-[11px] leading-relaxed">{feature}</span>
              </li>
            ))}
          </ol>
          <div className="border-t-[3px] border-line bg-surface-2 px-4 py-2.5 font-display text-[8px] uppercase tracking-[0.08em] text-muted">
            Locked // stage 02
          </div>
        </Panel>
      </div>
    </div>
  );
}
