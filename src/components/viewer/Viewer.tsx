import { useRef } from "react";
import { FileCard } from "@/components/files/FileCard";
import { SessionPicker } from "@/components/files/SessionPicker";
import { useFileDrop } from "@/hooks/useFileDrop";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";

/** The Viewer: File card, then the panel grid (panels arrive in build step 5). */
export function Viewer({ onFiles }: { onFiles: (files: File[]) => void }) {
  const t = useT();
  const card = useRef<HTMLElement>(null);
  const { dragging, handlers } = useFileDrop(onFiles);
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
      <section className="flex min-h-40 flex-1 items-center justify-center rounded-md border border-dashed border-border p-4 text-center text-muted-foreground">
        {t.panelsSoon}
      </section>
    </main>
  );
}
