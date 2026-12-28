import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PanelProps {
  title: string;
  /** Right side of the header: cursor readout, notes. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

/** A Panel: hairline card, 12 px/500 title, 10 px padding (SPEC §8). */
export function Panel({ title, aside, children, className, style }: PanelProps) {
  return (
    <section
      aria-label={title}
      style={style}
      className={cn(
        "flex min-h-0 min-w-0 flex-col gap-2 rounded-md border border-border p-2.5",
        className,
      )}
    >
      <header className="flex min-h-5 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-xs font-medium">{title}</h2>
        {aside}
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

/** Placeholder: dashed hairline box, muted centred text (SPEC §8). */
export function Placeholder({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full min-h-12 items-center justify-center rounded-sm border border-dashed border-border p-2 text-center text-xs text-muted-foreground">
      {children}
    </div>
  );
}
