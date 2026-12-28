import { Tip } from "@/components/ui/tooltip";
import { createContext, useContext, type ReactNode } from "react";
import { EllipsisIcon, type LucideIcon } from "lucide-react";
import { ActionMenu, type ActionItem } from "@/components/files/ActionMenu";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";

/**
 * Set by the grid (SPEC §6, always-on editing): the panel's ⋯ menu, whether it shows the ⠿ drag
 * handle (desktop), and its size while it is being resized.
 */
export const PanelEditContext = createContext<{
  actions: ActionItem[];
  handle: boolean;
  size?: string;
  /** The Panel's icon, shown muted before its title. */
  icon?: LucideIcon;
} | null>(null);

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
  const t = useT();
  const edit = useContext(PanelEditContext);
  return (
    <section
      aria-label={title}
      style={style}
      className={cn(
        "flex h-full min-h-0 min-w-0 flex-col gap-2 rounded-md border border-border bg-background p-2.5",
        className,
      )}
    >
      <header className="flex min-h-5 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 items-center gap-1">
          {edit?.handle && (
            <Tip label={t.dragToMove}>
              <span
                className="drag-handle -my-2 -ml-1 flex size-10 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-base text-muted-foreground hover:bg-muted active:cursor-grabbing"
                aria-hidden="true"
              >
                ⠿
              </span>
            </Tip>
          )}
          {edit?.icon && (
            <edit.icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          )}
          <h2 className="truncate text-xs font-medium">{title}</h2>
        </div>
        {edit ? (
          <div className="-my-2 flex items-center gap-1">
            {aside}
            {edit.size && (
              <span className="text-xs font-medium tabular-nums" aria-live="polite">
                {edit.size}
              </span>
            )}
            <ActionMenu
              label={t.panelActions(title)}
              icon={<EllipsisIcon aria-hidden="true" />}
              items={edit.actions}
            />
          </div>
        ) : (
          aside
        )}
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
