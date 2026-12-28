import { SettingsIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";

interface TopBarProps {
  onOpenSettings: () => void;
  /** Shown once the Viewer has files; Edit becomes Done while editing (SPEC §6). */
  edit?: { editing: boolean; toggle: () => void };
}

/** Persistent top bar: wordmark, Edit / Done and Settings (SPEC §2). */
export function TopBar({ onOpenSettings, edit }: TopBarProps) {
  const t = useT();
  return (
    <header className="sticky top-0 z-10 flex min-h-14 items-center gap-2 border-b border-border bg-background px-4 pt-[env(safe-area-inset-top)]">
      <span className="text-lg font-bold tracking-tight">{t.appName}</span>
      <span className="flex-1" />
      {edit && (
        <Button variant={edit.editing ? "default" : "outline"} onClick={edit.toggle}>
          {edit.editing ? t.done : t.edit}
        </Button>
      )}
      <Button variant="outline" size="icon" aria-label={t.settings} onClick={onOpenSettings}>
        <SettingsIcon aria-hidden="true" />
      </Button>
    </header>
  );
}
