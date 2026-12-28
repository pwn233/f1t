import type { ReactNode } from "react";
import { ExternalLinkIcon } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { APP_VERSION, BUILD_SHA, REPO_URL } from "@/build-info";
import { useIsTouchLayout } from "@/hooks/useMediaQuery";
import { useT } from "@/i18n/useT";
import { useSettings, type Smoothing } from "@/store/settings";
import { Button } from "@/components/ui/button";
import { resetLayout } from "@/store/resetLayout";
import { Segmented } from "./Segmented";
import { protoVariant } from "@/components/prototype/variant";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
      <div className="flex flex-col divide-y divide-border rounded-md border border-border">
        {children}
      </div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
      <span>{label}</span>
      {children}
    </div>
  );
}

interface SettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Settings as a side sheet on desktop and a bottom drawer on touch (SPEC §2). */
export function SettingsSheet({ open, onOpenChange }: SettingsSheetProps) {
  const t = useT();
  const touch = useIsTouchLayout();
  const s = useSettings();
  const variant = protoVariant();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={touch ? "bottom" : ({ A: "dialog", B: "right", C: "rise" } as const)[variant]}
        className={
          touch
            ? "max-h-[85dvh] rounded-t-xl pb-[env(safe-area-inset-bottom)]"
            : {
                A: "max-h-[85dvh] w-[min(440px,calc(100vw-2rem))]",
                B: "w-[400px] sm:max-w-[400px]",
                C: "max-h-[84dvh] w-[min(720px,calc(100vw-2rem))]",
              }[variant]
        }
      >
        <SheetHeader>
          <SheetTitle>{t.settings}</SheetTitle>
          <SheetDescription className="sr-only">{t.settings}</SheetDescription>
        </SheetHeader>
        <div
          className={
            !touch && variant === "C"
              ? "grid grid-cols-2 items-start gap-5 overflow-y-auto px-4 pb-6"
              : "flex flex-col gap-5 overflow-y-auto px-4 pb-6"
          }
        >
          <Group title={t.appearance}>
            <Row label={t.theme}>
              <Segmented
                label={t.theme}
                value={s.theme}
                onChange={s.setTheme}
                options={[
                  { value: "auto", label: t.themeAuto },
                  { value: "light", label: t.themeLight },
                  { value: "dark", label: t.themeDark },
                ]}
              />
            </Row>
          </Group>
          <Group title={t.units}>
            <Row label={t.distanceSpeed}>
              <Segmented
                label={t.distanceSpeed}
                value={s.units}
                onChange={s.setUnits}
                options={[
                  { value: "metric", label: t.metric },
                  { value: "imperial", label: t.imperial },
                ]}
              />
            </Row>
            <Row label={t.temperature}>
              <Segmented
                label={t.temperature}
                value={s.tempUnit}
                onChange={s.setTempUnit}
                options={[
                  { value: "c", label: "°C" },
                  { value: "f", label: "°F" },
                ]}
              />
            </Row>
          </Group>
          <Group title={t.language}>
            <Row label={t.language}>
              <Segmented
                label={t.language}
                value={s.lang}
                onChange={s.setLang}
                options={[
                  { value: "en", label: "English" },
                  { value: "th", label: "ไทย" },
                ]}
              />
            </Row>
          </Group>
          <Group title={t.charts}>
            <Row label={t.smoothing}>
              <Segmented
                label={t.smoothing}
                value={String(s.smoothing) as "0" | "5" | "30"}
                onChange={(v) => s.setSmoothing(Number(v) as Smoothing)}
                options={[
                  { value: "0", label: t.smoothingOff },
                  { value: "5", label: "5 s" },
                  { value: "30", label: "30 s" },
                ]}
              />
            </Row>
            <Row label={t.resetLayout}>
              <Button variant="outline" onClick={resetLayout}>
                {t.reset}
              </Button>
            </Row>
          </Group>
          <Group title={t.about}>
            <Row label={t.version}>
              <span className="text-muted-foreground">
                {APP_VERSION} · {BUILD_SHA}
              </span>
            </Row>
            <Row label={t.sampleRide}>
              <span className="text-xs text-muted-foreground">{t.sampleCredit}</span>
            </Row>
            <Row label={t.sourceCode}>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-sm border border-border px-3 hover:bg-muted"
              >
                {t.github}
                <ExternalLinkIcon className="size-4" aria-hidden="true" />
                <span className="sr-only">({t.opensNewTab})</span>
              </a>
            </Row>
          </Group>
        </div>
      </SheetContent>
    </Sheet>
  );
}
