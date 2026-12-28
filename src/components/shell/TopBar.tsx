import { Tip } from "@/components/ui/tooltip";
import { SettingsIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";

interface TopBarProps {
  onOpenSettings: () => void;
}

/** Persistent top bar: wordmark and Settings (SPEC §2). */
export function TopBar({ onOpenSettings }: TopBarProps) {
  const t = useT();
  return (
    <header className="sticky top-0 z-10 flex min-h-14 items-center gap-2 border-b border-border bg-background px-4 pt-[env(safe-area-inset-top)]">
      <span className="text-lg font-bold tracking-tight">{t.appName}</span>
      <span className="flex-1" />
      {/* Viewer actions (the hidden-panels button) render here from the lazy Viewer chunk. */}
      <div id="top-bar-slot" className="flex items-center gap-2 empty:hidden" />
      <Tip label={t.settings} side="bottom">
        <Button variant="outline" size="icon" aria-label={t.settings} onClick={onOpenSettings}>
          <SettingsIcon aria-hidden="true" />
        </Button>
      </Tip>
    </header>
  );
}
