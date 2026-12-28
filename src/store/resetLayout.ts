// Reset restores the default Layout for all widths at once, with an Undo toast (SPEC §6).
// Kept apart from the panels so Settings can use it without loading them.
import { messages } from "@/i18n/messages";
import { notify } from "@/lib/toast";
import { useLayout } from "./layout";
import { useSettings } from "./settings";

export function resetLayout(): void {
  const t = messages[useSettings.getState().lang];
  const before = useLayout.getState().reset();
  notify({
    title: t.layoutReset,
    action: { label: t.undo, run: () => useLayout.getState().restore(before) },
  });
}
