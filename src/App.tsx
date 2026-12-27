import { useState } from "react";
import { Landing } from "@/components/shell/Landing";
import { SettingsSheet } from "@/components/shell/SettingsSheet";
import { TopBar } from "@/components/shell/TopBar";
import { useApplySettings } from "@/hooks/useApplySettings";

interface AppProps {
  /** Called with files the user picked or dropped; decoding arrives in the next build step. */
  onFiles?: (files: File[]) => void;
}

const noop = () => {};

export default function App({ onFiles = noop }: AppProps) {
  useApplySettings();
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar onOpenSettings={() => setSettingsOpen(true)} />
      <Landing onFiles={onFiles} />
      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}
