import { useRef } from "react";
import { FileCard } from "@/components/files/FileCard";
import { SessionPicker } from "@/components/files/SessionPicker";
import { PanelGrid } from "@/components/panels/PanelGrid";
import { Segmented } from "@/components/shell/Segmented";
import { useFileDrop } from "@/hooks/useFileDrop";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { useSettings, type XAxis } from "@/store/settings";

/** The Viewer: File card, the Distance | Time toggle, then the panel grid. */
export function Viewer({ onFiles }: { onFiles: (files: File[]) => void }) {
  const t = useT();
  const card = useRef<HTMLElement>(null);
  const { dragging, handlers } = useFileDrop(onFiles);
  const xAxis = useSettings((s) => s.xAxis);
  const setXAxis = useSettings((s) => s.setXAxis);
  return (
    <main
      {...handlers}
      data-dragging={dragging || undefined}
      className={cn(
        "flex flex-1 flex-col gap-2 p-2 outline-2 -outline-offset-4 outline-transparent sm:p-4",
        dragging && "outline-dashed outline-foreground",
      )}
    >
      <FileCard ref={card} />
      <SessionPicker anchor={card} />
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
