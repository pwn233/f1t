import { useState, type ReactNode } from "react";
import { Menu } from "@base-ui/react/menu";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsTouchLayout } from "@/hooks/useMediaQuery";

export interface ActionItem {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
}

interface ActionMenuProps {
  /** Accessible name of the trigger, and the drawer title on touch. */
  label: string;
  items: ActionItem[];
  /** An icon-only trigger, or … */
  icon?: ReactNode;
  /** … a text trigger (its text is its name). */
  text?: string;
  disabled?: boolean;
}

/** A dropdown on desktop and a bottom drawer on touch (SPEC §2 drawer rule). */
export function ActionMenu({ label, items, icon, text, disabled }: ActionMenuProps) {
  const touch = useIsTouchLayout();
  const [open, setOpen] = useState(false);
  const triggerProps = text
    ? ({ variant: "outline", disabled } as const)
    : ({ variant: "ghost", size: "icon", "aria-label": label, disabled } as const);
  const trigger = <Button {...triggerProps} />;

  if (touch) {
    return (
      <>
        <Button {...triggerProps} onClick={() => setOpen(true)}>
          {text ?? icon}
        </Button>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent
            side="bottom"
            className="rounded-t-xl pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            <SheetHeader>
              <SheetTitle className="truncate pr-10">{label}</SheetTitle>
            </SheetHeader>
            <div className="flex flex-col px-2">
              {items.map((item) => (
                <Button
                  key={item.label}
                  variant="ghost"
                  size="lg"
                  className="justify-start px-3"
                  disabled={item.disabled}
                  onClick={() => {
                    setOpen(false);
                    item.onSelect();
                  }}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </SheetContent>
        </Sheet>
      </>
    );
  }

  return (
    <Menu.Root>
      <Menu.Trigger render={trigger}>{text ?? icon}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="z-50 outline-none" sideOffset={4} align="end">
          <Menu.Popup className="min-w-44 rounded-md border border-border bg-popover py-1 text-popover-foreground outline-none">
            {items.map((item) => (
              <Menu.Item
                key={item.label}
                disabled={item.disabled}
                onClick={item.onSelect}
                className="flex h-10 cursor-pointer items-center px-3 data-disabled:cursor-default outline-none select-none data-disabled:opacity-50 data-highlighted:bg-muted"
              >
                {item.label}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
