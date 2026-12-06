import { Panel } from "../ui/Panel";

function PixelHeart() {
  return (
    <svg
      aria-hidden="true"
      className="h-9 w-9"
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      focusable="false"
    >
      <g fill="currentColor">
        <rect x="2" y="3" width="4" height="2" />
        <rect x="10" y="3" width="4" height="2" />
        <rect x="2" y="5" width="12" height="3" />
        <rect x="4" y="8" width="8" height="2" />
        <rect x="6" y="10" width="4" height="2" />
        <rect x="8" y="12" width="2" height="1" />
      </g>
    </svg>
  );
}

export function EncouragementPanel() {
  return (
    <Panel tone="accent" className="overflow-hidden">
      <div className="flex items-start gap-3 p-4 sm:p-5">
        <span className="hidden h-14 w-14 shrink-0 items-center justify-center border-[3px] border-line bg-yellow text-ink shadow-[3px_3px_0_var(--pt-shadow)] sm:flex">
          <PixelHeart />
        </span>
        <div className="min-w-0">
          <span className="inline-block border-2 border-line bg-orange px-1.5 py-0.5 font-display text-[8px] uppercase leading-none tracking-[0.06em] text-ink">
            Daily buff
          </span>
          <h2 className="mt-3 font-display text-[19px] uppercase leading-[1.15] tracking-wide text-ink sm:text-[21px]">
            Small pixels.
            <br />
            Big picture.
          </h2>
          <p className="mt-2 max-w-[34ch] text-[11px] leading-relaxed text-ink/75 sm:text-xs">
            Progress is built one block at a time. Keep your cursor moving and let
            today's small wins stack up.
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t-[3px] border-line bg-yellow px-4 py-2 font-display text-[8px] uppercase tracking-[0.08em] text-ink sm:px-5">
        <span>+1 focus</span>
        <span>Keep going_player</span>
      </div>
    </Panel>
  );
}
