// The Base UI tooltip itself (lazy chunk, see tooltip.tsx): positioning code stays out of the
// first load.
import type { ReactElement, ReactNode } from "react";
import { Tooltip } from "@base-ui/react/tooltip";

export function TipImpl({
  label,
  children,
  side,
}: {
  label: ReactNode;
  children: ReactElement;
  side: "top" | "bottom" | "left" | "right";
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger delay={500} render={children} />
      <Tooltip.Portal>
        <Tooltip.Positioner side={side} sideOffset={6} className="z-[60]">
          <Tooltip.Popup
            data-slot="tooltip"
            className="rounded-sm bg-foreground px-2 py-1 text-xs text-background shadow-md transition-[opacity,scale] duration-100 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0"
          >
            {label}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
