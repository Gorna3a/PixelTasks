import { Check, Database, Laptop, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { useTheme } from "../hooks/useTheme";
import { cn } from "../lib/cn";
import { appStorage, getStorageDiagnostics } from "../services/storage";
import type { StorageDiagnostics } from "../services/storage";
import type { Theme } from "../types";
import { Badge } from "../components/ui/Badge";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import { SectionHeading } from "../components/ui/SectionHeading";

interface ThemeOption {
  value: Theme;
  label: string;
  description: string;
  background: string;
  surface: string;
  secondary: string;
  foreground: string;
  accent: string;
  orange: string;
}

const themeOptions: ThemeOption[] = [
  {
    value: "light",
    label: "Light.cfg",
    description: "Warm beige CRT with lime phosphor highlights.",
    background: "#D6CFBC",
    surface: "#EFE9D9",
    secondary: "#CFC8B5",
    foreground: "#161616",
    accent: "#A6E000",
    orange: "#FF6B1A",
  },
  {
    value: "dark",
    label: "Dark.cfg",
    description: "Deep charcoal terminal with electric lime glow.",
    background: "#0F100E",
    surface: "#1C1E1A",
    secondary: "#252822",
    foreground: "#DDE6C8",
    accent: "#BFFF00",
    orange: "#FF6B1A",
  },
];

function formatDriver(driver: string): string {
  return driver.replace(/-/g, " ");
}

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [storage, setStorage] = useState<StorageDiagnostics>(() => getStorageDiagnostics());

  useEffect(() => {
    let cancelled = false;

    void appStorage.get("__storage_migrated_from_webview_v1__").finally(() => {
      if (!cancelled) setStorage(getStorageDiagnostics());
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <PageHeader
        eyebrow="System // configuration"
        title="Settings"
        description="Choose your phosphor theme and inspect the local persistence layer used by PixelTasks."
        action={<Badge tone="accent">Local-only</Badge>}
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)] xl:items-start">
        <Panel className="overflow-hidden">
          <SectionHeading kicker="Display" title="Appearance" />
          <div className="p-4 sm:p-5">
            <p className="text-[12px] leading-relaxed text-muted">
              Both themes use the PixelCode palette. Your choice is saved through the
              local storage service, not a remote account.
            </p>

            <div
              role="group"
              aria-label="Colour theme"
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              {themeOptions.map((option) => {
                const isActive = theme === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setTheme(option.value)}
                    className={cn(
                      "border-[3px] p-3 text-left transition-transform duration-100",
                      isActive
                        ? "border-line bg-page shadow-pixel-sm"
                        : "border-line/40 bg-surface hover:border-line hover:bg-surface-2",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-[10px] uppercase tracking-[0.06em]">
                        {option.label}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex h-5 w-5 items-center justify-center border-2 border-line",
                          isActive ? "bg-accent text-ink" : "bg-surface",
                        )}
                      >
                        {isActive ? <Check size={12} strokeWidth={3} /> : null}
                      </span>
                    </div>

                    <div
                      aria-hidden="true"
                      className="mt-3 border-[3px] p-2"
                      style={{
                        backgroundColor: option.background,
                        borderColor: option.foreground,
                      }}
                    >
                      <div
                        className="border-[2px] p-2"
                        style={{
                          backgroundColor: option.surface,
                          borderColor: option.foreground,
                        }}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="h-2 w-4" style={{ backgroundColor: option.accent }} />
                          <span className="h-2 w-2" style={{ backgroundColor: option.orange }} />
                          <span className="ml-auto h-2 w-6" style={{ backgroundColor: option.secondary }} />
                        </div>
                        <div className="mt-2 h-1.5 w-3/4" style={{ backgroundColor: option.foreground }} />
                        <div className="mt-1.5 h-1.5 w-1/2" style={{ backgroundColor: option.secondary }} />
                      </div>
                    </div>

                    <p className="mt-3 text-[10px] leading-relaxed text-muted">{option.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="border-t-[3px] border-line bg-surface-2 px-4 py-2.5 font-display text-[8px] uppercase tracking-[0.08em] text-muted">
            Theme preference // persisted locally
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel className="overflow-hidden">
            <SectionHeading
              kicker="Data layer"
              title="Storage"
              action={<span className="pixel-status-led" aria-hidden="true" />}
            />
            <dl>
              <div className="flex items-center justify-between gap-4 border-t-[3px] border-line px-4 py-3 first:border-t-0">
                <dt className="font-display text-[9px] uppercase tracking-wider text-muted">Adapter</dt>
                <dd className="flex items-center gap-2 text-right font-display text-[9px] uppercase tracking-wide">
                  <Database size={13} aria-hidden="true" />
                  {formatDriver(storage.driver)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t-[3px] border-line px-4 py-3">
                <dt className="font-display text-[9px] uppercase tracking-wider text-muted">Status</dt>
                <dd className="font-display text-[9px] uppercase tracking-wide">{storage.status}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t-[3px] border-line px-4 py-3">
                <dt className="font-display text-[9px] uppercase tracking-wider text-muted">Migration</dt>
                <dd className="font-display text-[9px] uppercase tracking-wide">{storage.migration}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t-[3px] border-line px-4 py-3">
                <dt className="font-display text-[9px] uppercase tracking-wider text-muted">Namespace</dt>
                <dd className="font-mono text-[10px] uppercase">pixeltasks</dd>
              </div>
              <div className="border-t-[3px] border-line px-4 py-3">
                <p className="text-[10px] leading-relaxed text-muted">
                  Tauri Store is preferred inside native builds. Browser/dev mode falls back to WebView local storage.
                  Existing WebView data is migrated into native storage when available and kept intact until migration succeeds.
                </p>
                {storage.message ? (
                  <p className="mt-2 border-[2px] border-line bg-surface-2 px-2 py-2 text-[10px] leading-relaxed text-muted">
                    {storage.message}
                  </p>
                ) : null}
              </div>
            </dl>
          </Panel>

          <Panel className="overflow-hidden">
            <SectionHeading kicker="Platforms" title="Targets" showLed={false} />
            <ul>
              <li className="flex items-center gap-3 border-t-[3px] border-line px-4 py-3">
                <Laptop size={17} aria-hidden="true" className="text-muted" />
                <div>
                  <p className="font-display text-[10px] uppercase tracking-wide">Windows / Linux</p>
                  <p className="mt-0.5 text-[9px] text-muted">Desktop shell with sidebar navigation</p>
                </div>
              </li>
              <li className="flex items-center gap-3 border-t-[3px] border-line px-4 py-3">
                <Smartphone size={17} aria-hidden="true" className="text-muted" />
                <div>
                  <p className="font-display text-[10px] uppercase tracking-wide">Android</p>
                  <p className="mt-0.5 text-[9px] text-muted">Compact top bar and bottom navigation</p>
                </div>
              </li>
            </ul>
            <div className="border-t-[3px] border-line bg-surface-2 px-4 py-2.5 font-display text-[8px] uppercase tracking-[0.08em] text-muted">
              One React frontend // three targets
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
