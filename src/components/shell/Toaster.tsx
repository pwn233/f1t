import { useState, type ReactNode } from "react";
import { Toast } from "@base-ui/react/toast";
import { XIcon } from "lucide-react";
import { useT } from "@/i18n/useT";
import { toastManager } from "@/lib/toast";

/**
 * Toasts (SPEC §7, §8): inverted ink surface, bottom on touch, bottom-right on desktop,
 * about 5 s, with Undo or Details where relevant.
 */
export function Toaster({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider toastManager={toastManager} limit={3}>
      {children}
      <Toast.Portal>
        <Toast.Viewport className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[60] flex flex-col gap-2 outline-none sm:right-4 sm:left-auto sm:w-[26rem]">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

function ToastList() {
  const { toasts } = Toast.useToastManager();
  return toasts.map((toast) => <Item key={toast.id} toast={toast} />);
}

const ghostOnInk =
  "inline-flex h-8 shrink-0 items-center rounded-sm border border-current/40 px-2 text-xs font-medium hover:bg-background/15";

function Item({ toast }: { toast: Toast.Root.ToastObject<{ details?: string[] }> }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const details = toast.data?.details;
  return (
    <Toast.Root
      toast={toast}
      className="rounded-md bg-foreground text-background transition-[opacity,transform] duration-200 data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0"
    >
      <Toast.Content className="flex flex-col gap-2 p-3">
        <div className="flex items-center gap-2">
          <Toast.Title className="flex-1 text-sm" />
          {details && (
            <button
              type="button"
              className={ghostOnInk}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {t.details}
            </button>
          )}
          {toast.actionProps && <Toast.Action className={ghostOnInk} />}
          <Toast.Close
            aria-label={t.dismiss}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-sm hover:bg-background/15"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </Toast.Close>
        </div>
        {details && open && (
          <ul className="list-disc pl-5 text-xs">
            {details.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        )}
      </Toast.Content>
    </Toast.Root>
  );
}
