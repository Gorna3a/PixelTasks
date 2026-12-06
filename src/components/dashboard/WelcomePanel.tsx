import { ArrowRight, Monitor } from "lucide-react";
import { Badge } from "../ui/Badge";
import { Panel } from "../ui/Panel";

function getDateParts() {
  const today = new Date();
  return {
    day: String(today.getDate()).padStart(2, "0"),
    month: today
      .toLocaleDateString("en-US", { month: "short" })
      .toUpperCase(),
    weekday: today
      .toLocaleDateString("en-US", { weekday: "short" })
      .toUpperCase(),
    year: String(today.getFullYear()),
  };
}

export function WelcomePanel() {
  const date = getDateParts();

  return (
    <Panel elevation="deep" className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b-[3px] border-line bg-surface-2 px-4 py-2.5 sm:px-5">
        <div aria-hidden="true" className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 border-2 border-line bg-yellow" />
          <span className="h-2.5 w-2.5 border-2 border-line bg-orange" />
          <span className="h-2.5 w-2.5 border-2 border-line bg-accent" />
        </div>
        <span className="ml-1 font-display text-[9px] uppercase tracking-[0.1em]">
          Operator console
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5 font-display text-[9px] uppercase tracking-[0.06em] text-muted">
          <span aria-hidden="true" className="pixel-status-led" />
          Session 001
          <span className="hidden sm:inline">// Online</span>
        </span>
      </div>

      <div className="relative grid gap-6 p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_180px] md:items-center lg:p-8">
        <div
          aria-hidden="true"
          className="absolute bottom-4 right-[225px] hidden h-2 w-2 bg-orange lg:block"
        />
        <div
          aria-hidden="true"
          className="absolute right-[250px] top-5 hidden h-3 w-3 border-2 border-line bg-yellow lg:block"
        />

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent" className="px-2 py-1">
              System ready
            </Badge>
            <span className="font-display text-[9px] uppercase tracking-[0.1em] text-muted">
              {date.weekday} / {date.month} {date.day}
            </span>
          </div>

          <h1 className="mt-4 font-display text-[clamp(1.75rem,4.2vw,3.4rem)] uppercase leading-[0.92] tracking-[-0.015em]">
            Welcome back,
            <br />
            Player
            <span
              aria-hidden="true"
              className="ml-1 inline-block h-[0.2em] w-[0.2em] bg-orange align-baseline"
            />
          </h1>

          <p className="mt-4 max-w-[50ch] text-[13px] leading-relaxed text-muted sm:text-sm">
            Your quest log is ready. Turn a clear desk into a clear head and build
            momentum one small, sharp block at a time.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 border-2 border-line bg-page px-2 py-1 font-display text-[8px] uppercase tracking-[0.08em]">
              <Monitor size={11} aria-hidden="true" />
              One frontend
            </span>
            <span className="border-2 border-line bg-page px-2 py-1 font-display text-[8px] uppercase tracking-[0.08em]">
              Three targets
            </span>
            <span className="inline-flex items-center gap-1 font-display text-[8px] uppercase tracking-[0.08em] text-muted">
              Win / Linux / Android
              <ArrowRight size={11} aria-hidden="true" />
            </span>
          </div>
        </div>

        <aside
          aria-label="Today's date"
          className="relative hidden border-[3px] border-line bg-page p-3 shadow-pixel md:block"
        >
          <span
            aria-hidden="true"
            className="absolute -left-[3px] -top-[3px] h-3 w-3 border-b-[3px] border-r-[3px] border-line bg-orange"
          />
          <div className="flex items-center justify-between border-b-2 border-line/40 pb-2 font-display text-[8px] uppercase tracking-[0.1em] text-muted">
            <span>Date.log</span>
            <span>{date.weekday}</span>
          </div>
          <div className="my-3 flex items-end gap-2">
            <span className="font-pixel text-[38px] leading-none tracking-tighter">
              {date.day}
            </span>
            <div className="pb-0.5">
              <p className="font-display text-[12px] uppercase leading-none">{date.month}</p>
              <p className="mt-1 font-display text-[9px] leading-none text-muted">
                {date.year}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 border-t-2 border-line/40 pt-2 font-display text-[8px] uppercase tracking-[0.08em]">
            <span aria-hidden="true" className="h-2 w-2 border border-line bg-accent" />
            Focus mode
          </div>
        </aside>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t-[3px] border-line bg-surface-2 px-4 py-2.5 font-display text-[8px] uppercase tracking-[0.08em] text-muted sm:px-5">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2 w-2 bg-fg/30" />
          Connection: local
        </span>
        <span>No cloud // no noise // just tasks</span>
      </div>
    </Panel>
  );
}
