import { lazy, Suspense, useEffect, useState } from "react";
import { Landing } from "@/components/shell/Landing";
import { SettingsSheet } from "@/components/shell/SettingsSheet";
import { Toaster } from "@/components/shell/Toaster";
import { TopBar } from "@/components/shell/TopBar";
import { useApplySettings } from "@/hooks/useApplySettings";
import { useFiles } from "@/store/files";

// The Viewer (File card, menus, session picker) loads on demand so Landing stays light (SPEC §9).
const loadViewer = () => import("@/components/viewer/Viewer");
const Viewer = lazy(async () => ({ default: (await loadViewer()).Viewer }));

interface AppProps {
  /** Override what happens to picked or dropped files (tests); defaults to adding them. */
  onFiles?: (files: File[]) => void;
}

const addFiles = (files: File[]) => {
  void loadViewer();
  void useFiles.getState().addFiles(files);
};

export default function App({ onFiles = addFiles }: AppProps) {
  useApplySettings();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const hasFiles = useFiles((s) => s.files.length > 0);

  useEffect(() => {
    void useFiles.getState().init();
  }, []);

  return (
    <Toaster>
      <div className="flex min-h-dvh flex-col">
        <TopBar onOpenSettings={() => setSettingsOpen(true)} />
        {/* One screen, no router: Landing is the Viewer with no Open files (SPEC §2). */}
        {hasFiles ? (
          <Suspense fallback={<main className="flex-1" />}>
            <Viewer onFiles={onFiles} />
          </Suspense>
        ) : (
          <Landing onFiles={onFiles} />
        )}
        <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
      </div>
    </Toaster>
  );
}
