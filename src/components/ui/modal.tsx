// A modal surface that is a centred dialog on desktop and a bottom drawer (swipe down to close)
// on phones and tablets (SPEC §2). Chosen in the dialog/drawer prototype, wayfinder ticket #27.
import { createContext, useContext, type ComponentProps, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Drawer } from "@base-ui/react/drawer";
import { XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/ui/tooltip";
import { useIsTouchLayout } from "@/hooks/useMediaQuery";
import { useT } from "@/i18n/useT";

const DrawerMode = createContext(false);

interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}

/** Dialog on desktop, drawer on touch or narrow layouts (`useIsTouchLayout`). */
export function Modal({ open, onOpenChange, children }: ModalProps) {
  const drawer = useIsTouchLayout();
  const Root = drawer ? Drawer.Root : Dialog.Root;
  return (
    <DrawerMode.Provider value={drawer}>
      <Root open={open} onOpenChange={(o) => onOpenChange(o)}>
        {children}
      </Root>
    </DrawerMode.Provider>
  );
}

/** Whether the surrounding Modal renders as a drawer. */
export const useModalIsDrawer = () => useContext(DrawerMode);

const DRAWER_EASE = "ease-[cubic-bezier(0.32,0.72,0,1)]";

interface ModalContentProps {
  children: ReactNode;
  /** Classes for both forms; `dialogClassName` / `drawerClassName` add to one form only. */
  className?: string;
  dialogClassName?: string;
  drawerClassName?: string;
  showCloseButton?: boolean;
}

export function ModalContent({
  children,
  className,
  dialogClassName,
  drawerClassName,
  showCloseButton = true,
}: ModalContentProps) {
  const t = useT();
  const drawer = useModalIsDrawer();
  const Close = drawer ? Drawer.Close : Dialog.Close;
  const close = showCloseButton && (
    <Tip label={t.close}>
      <Close
        data-slot="modal-close"
        render={<Button variant="ghost" className="absolute top-3 right-3" size="icon-sm" />}
      >
        <XIcon />
        <span className="sr-only">{t.close}</span>
      </Close>
    </Tip>
  );
  const surface =
    "flex flex-col gap-4 bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg outline-none";

  if (drawer) {
    return (
      <Drawer.Portal>
        <Drawer.Backdrop
          className={`fixed inset-0 z-50 bg-black opacity-[calc(0.2*(1-var(--drawer-swipe-progress)))] transition-opacity duration-[400ms] ${DRAWER_EASE} data-swiping:duration-0 data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-[calc(var(--drawer-swipe-strength)*250ms)] dark:opacity-[calc(0.6*(1-var(--drawer-swipe-progress)))]`}
        />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
          <Drawer.Popup
            data-slot="modal-content"
            data-form="drawer"
            className={cn(
              surface,
              `relative max-h-[85dvh] w-full touch-auto overscroll-contain rounded-t-xl border-t pb-[max(1rem,env(safe-area-inset-bottom))] [transform:translateY(var(--drawer-swipe-movement-y))] transition-transform duration-[400ms] ${DRAWER_EASE} data-swiping:select-none data-starting-style:[transform:translateY(100%)] data-ending-style:[transform:translateY(100%)] data-ending-style:duration-[calc(var(--drawer-swipe-strength)*250ms)]`,
              className,
              drawerClassName,
            )}
          >
            {/* Grab bar: the visual cue that the drawer can be swiped down. */}
            <div
              aria-hidden="true"
              className="mx-auto -mb-2 mt-2 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/40"
            />
            {children}
            {close}
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    );
  }

  return (
    <Dialog.Portal>
      <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20 transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs" />
      <Dialog.Popup
        data-slot="modal-content"
        data-form="dialog"
        className={cn(
          surface,
          "fixed top-1/2 left-1/2 z-50 max-h-[85dvh] w-[min(440px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-xl border transition-[scale,opacity] duration-150 ease-out data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 data-ending-style:duration-100",
          className,
          dialogClassName,
        )}
      >
        {children}
        {close}
      </Dialog.Popup>
    </Dialog.Portal>
  );
}

export function ModalHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="modal-header"
      className={cn("flex flex-col gap-0.5 p-4", className)}
      {...props}
    />
  );
}

export function ModalTitle({ className, ...props }: Dialog.Title.Props) {
  const Title = useModalIsDrawer() ? Drawer.Title : Dialog.Title;
  return (
    <Title
      data-slot="modal-title"
      className={cn("text-base font-medium text-foreground", className)}
      {...props}
    />
  );
}

export function ModalDescription({ className, ...props }: Dialog.Description.Props) {
  const Description = useModalIsDrawer() ? Drawer.Description : Dialog.Description;
  return (
    <Description
      data-slot="modal-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}
