import { useRef } from "react";
import { HistoryIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFileDrop } from "@/hooks/useFileDrop";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { useFiles } from "@/store/files";
import { openSample } from "@/files/sample";

interface LandingProps {
  onFiles: (files: File[]) => void;
  onSample?: () => void;
}

/** Viewer empty state: the whole screen is a drop target (SPEC §2, wireframe variant B). */
export function Landing({ onFiles, onSample = () => void openSample() }: LandingProps) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const { dragging, handlers } = useFileDrop(onFiles);
  const recent = useFiles((s) => s.recent);
  const reopen = useFiles((s) => s.reopen);

  return (
    <main className="flex flex-1 flex-col gap-2 p-4" {...handlers}>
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
          <Button variant="outline" onClick={onSample}>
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
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) onFiles(files);
          }}
        />
      </section>
      {recent && recent.entries.length > 0 && (
        <div className="flex min-h-12 items-center gap-3 rounded-md border border-border py-1 pr-1 pl-3">
          <HistoryIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="text-muted-foreground">{t.lastOpened}</span>
          <span className="min-w-0 flex-1 truncate">
            {recent.entries[0]!.name}
            {recent.entries.length > 1 && ` ${t.moreFiles(recent.entries.length - 1)}`}
          </span>
          <Button variant="outline" onClick={() => void reopen()}>
            {t.reopen}
          </Button>
        </div>
      )}
    </main>
  );
}
