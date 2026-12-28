// One global toast manager, so stores can report results outside React (SPEC §7 Toasts).
import { Toast } from "@base-ui/react/toast";

export const toastManager = Toast.createToastManager();

export interface Notice {
  title: string;
  /** Grouped rejections, shown behind "Details". */
  details?: string[];
  action?: { label: string; run: () => void };
}

export const TOAST_MS = 5000;

export function notify(n: Notice): void {
  toastManager.add({
    title: n.title,
    timeout: TOAST_MS,
    data: { details: n.details },
    actionProps: n.action ? { children: n.action.label, onClick: n.action.run } : undefined,
  });
}
