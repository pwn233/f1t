import { lazy, Suspense, useEffect, useState } from "react";
import { Landing } from "@/components/shell/Landing";
import { Toaster } from "@/components/shell/Toaster";
import { TopBar } from "@/components/shell/TopBar";
import { useApplySettings } from "@/hooks/useApplySettings";
import { listenForLaunchFiles, takeSharedFiles } from "@/files/incoming";
import { useFiles, warmDecoder } from "@/store/files";
import { useLayout } from "@/store/layout";
import { PrototypeSwitcher } from "@/components/prototype/PrototypeSwitcher";
import "@/components/prototype/variant"; // PROTOTYPE (#28): ?slow= decode delay

// The Viewer (File card, menus, session picker) loads on demand so Landing stays light (SPEC §9).
// Once loaded it renders directly: a lazy component would wait out React's ~300 ms Suspense
// reveal throttle on first show, even when its chunk is already here.
let loadedViewer: typeof import("@/components/viewer/Viewer").Viewer | undefined;
const loadViewer = () =>
  import("@/components/viewer/Viewer").then((m) => (loadedViewer = m.Viewer));
const LazyViewer = lazy(async () => ({ default: await loadViewer() }));

// Settings (with the dialog and drawer code) loads the same way: preloaded at idle, rendered directly.
let loadedSettings: typeof import("@/components/shell/SettingsSheet").SettingsSheet | undefined;
const loadSettings = () =>
  import("@/components/shell/SettingsSheet").then((m) => (loadedSettings = m.SettingsSheet));
const LazySettings = lazy(async () => ({ default: await loadSettings() }));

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
  const LoadedViewer = loadedViewer;
  const LoadedSettings = loadedSettings;
  const editing = useLayout((s) => s.editing);
  const setEditing = useLayout((s) => s.setEditing);

  // Edit mode belongs to the Viewer: leaving it (no files) ends editing.
  useEffect(() => {
    if (!hasFiles) setEditing(false);
  }, [hasFiles, setEditing]);

  useEffect(() => {
    // Restore first, then add anything shared to the app or opened with it.
    void useFiles
      .getState()
      .init()
      .then(takeSharedFiles)
      .then((files) => files.length && addFiles(files));
    listenForLaunchFiles(addFiles);
  }, []);

  // Once Landing is idle, fetch the Viewer (with the charts) and the decoder, so the first file opens fast.
  useEffect(() => {
    const run = () => {
      void loadViewer();
      void loadSettings();
      warmDecoder();
    };
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(run);
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(run, 1500);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <Toaster>
      <div className="flex min-h-dvh flex-col">
        <TopBar
          onOpenSettings={() => setSettingsOpen(true)}
          edit={hasFiles ? { editing, toggle: () => setEditing(!editing) } : undefined}
        />
        {/* One screen, no router: Landing is the Viewer with no Open files (SPEC §2). */}
        {hasFiles ? (
          LoadedViewer ? (
            <LoadedViewer onFiles={onFiles} />
          ) : (
            <Suspense fallback={<main className="flex-1" />}>
              <LazyViewer onFiles={onFiles} />
            </Suspense>
          )
        ) : (
          <Landing onFiles={onFiles} />
        )}
        {LoadedSettings ? (
          <LoadedSettings open={settingsOpen} onOpenChange={setSettingsOpen} />
        ) : (
          settingsOpen && (
            <Suspense fallback={null}>
              <LazySettings open onOpenChange={setSettingsOpen} />
            </Suspense>
          )
        )}
        {import.meta.env.DEV && <PrototypeSwitcher />}
      </div>
    </Toaster>
  );
}
