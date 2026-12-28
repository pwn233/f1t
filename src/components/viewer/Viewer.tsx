import { useRef } from "react";
import { FileCard } from "@/components/files/FileCard";
import { SessionPicker } from "@/components/files/SessionPicker";
import { EditBar } from "@/components/panels/EditBar";
import { PanelGrid } from "@/components/panels/PanelGrid";
import { Segmented } from "@/components/shell/Segmented";
import { useFileDrop } from "@/hooks/useFileDrop";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { useIsTouchLayout } from "@/hooks/useMediaQuery";
import { useLayout } from "@/store/layout";
import { useSettings, type XAxis } from "@/store/settings";

/** The Viewer: File card, the Distance | Time toggle, then the panel grid. */
export function Viewer({ onFiles }: { onFiles: (files: File[]) => void }) {
  const t = useT();
  const card = useRef<HTMLElement>(null);
  const { dragging, handlers } = useFileDrop(onFiles);
  const xAxis = useSettings((s) => s.xAxis);
  const setXAxis = useSettings((s) => s.setXAxis);
  const editing = useLayout((s) => s.editing);
  const touch = useIsTouchLayout();
  return (
    <main
      {...handlers}
      data-dragging={dragging || undefined}
      className={cn(
        "flex flex-1 flex-col gap-2 p-2 outline-2 -outline-offset-4 outline-transparent sm:p-4",
        dragging && "outline-dashed outline-foreground",
        editing && touch && "pb-20", // room for the bottom dock
      )}
    >
      <FileCard ref={card} />
      <SessionPicker anchor={card} />
      <EditBar />
      <div className="flex justify-end">
        <Segmented<XAxis>
          label={t.xAxis}
          value={xAxis}
          onChange={setXAxis}
          options={[
            { value: "distance", label: t.xDistance },
            { value: "time", label: t.xTime },
          ]}
        />
      </div>
      <PanelGrid />
    </main>
  );
}
