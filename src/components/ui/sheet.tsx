import * as React from "react";
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { XIcon } from "lucide-react";

function Sheet({ ...props }: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/10 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs",
        className,
      )}
      {...props}
    />
  );
}

// PROTOTYPE (wayfinder ticket #27): `side` gains "dialog" (centred, fade + scale) and "rise"
// (top-anchored, slides up). Edges slide fully in with an iOS-like curve instead of 40 px.
const DRAWER_EASE = "ease-[cubic-bezier(0.32,0.72,0,1)]";
const SIDE_CLASSES = {
  bottom: `inset-x-0 bottom-0 h-auto border-t duration-[400ms] ${DRAWER_EASE} data-starting-style:translate-y-full data-ending-style:translate-y-full data-ending-style:duration-[250ms]`,
  top: `inset-x-0 top-0 h-auto border-b duration-[400ms] ${DRAWER_EASE} data-starting-style:-translate-y-full data-ending-style:-translate-y-full`,
  right: `inset-y-0 right-0 h-full w-3/4 border-l sm:max-w-sm duration-[400ms] ${DRAWER_EASE} data-starting-style:translate-x-full data-ending-style:translate-x-full data-ending-style:duration-[250ms]`,
  left: `inset-y-0 left-0 h-full w-3/4 border-r sm:max-w-sm duration-[400ms] ${DRAWER_EASE} data-starting-style:-translate-x-full data-ending-style:-translate-x-full`,
  dialog:
    "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-xl border duration-150 ease-out data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 data-ending-style:duration-100",
  rise: "top-[8dvh] left-1/2 -translate-x-1/2 rounded-xl border duration-200 ease-out data-starting-style:translate-y-6 data-starting-style:opacity-0 data-ending-style:translate-y-3 data-ending-style:opacity-0 data-ending-style:duration-150",
} as const;

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  ...props
}: SheetPrimitive.Popup.Props & {
  side?: keyof typeof SIDE_CLASSES;
  showCloseButton?: boolean;
}) {
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Popup
        data-slot="sheet-content"
        data-side={side}
        className={cn(
          "fixed z-50 flex flex-col gap-4 bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg transition-[translate,scale,opacity]",
          SIDE_CLASSES[side],
          className,
        )}
        {...props}
      >
        {side === "bottom" && (
          <div
            aria-hidden="true"
            className="mx-auto -mb-2 mt-2 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/30"
          />
        )}
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close
            data-slot="sheet-close"
            render={<Button variant="ghost" className="absolute top-3 right-3" size="icon-sm" />}
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Popup>
    </SheetPortal>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-0.5 p-4", className)}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4", className)}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("text-base font-medium text-foreground", className)}
      {...props}
    />
  );
}

function SheetDescription({ className, ...props }: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
};
