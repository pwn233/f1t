import { useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";

interface LandingProps {
  onFiles: (files: File[]) => void;
}

/** Viewer empty state: the whole screen is a drop target (SPEC §2, wireframe variant B). */
export function Landing({ onFiles }: LandingProps) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    onFiles(Array.from(e.dataTransfer.files));
  };

  return (
    <main
      className="flex flex-1 flex-col p-4"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <section
        aria-label={t.chooseFiles}
        data-dragging={dragging || undefined}
        className={cn(
          "flex flex-1 flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed border-border bg-muted px-6 py-10 text-center transition-colors",
          dragging && "border-foreground bg-accent",
        )}
      >
        <h1 className="text-5xl leading-none font-bold tracking-tighter whitespace-pre-line sm:text-7xl">
          {t.dropTitle}
        </h1>
        <p className="text-muted-foreground">{t.dropHint}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => input.current?.click()}>{t.chooseFiles}</Button>
          <Button variant="outline" disabled>
            {t.trySample}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{t.privacy}</p>
        <input
          ref={input}
          type="file"
          accept=".fit"
          multiple
          hidden
          data-testid="file-input"
          onChange={(e) => {
            onFiles(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </section>
    </main>
  );
}
