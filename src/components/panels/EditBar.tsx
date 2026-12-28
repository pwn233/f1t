import { useEffect } from "react";
import { ActionMenu } from "@/components/files/ActionMenu";
import { Button } from "@/components/ui/button";
import { useIsTouchLayout } from "@/hooks/useMediaQuery";
import { useT } from "@/i18n/useT";
import { useLayout } from "@/store/layout";
import { resetLayout, usePanels } from "./usePanels";

/**
 * Edit chrome (SPEC §6): a toolbar under the File card on desktop, a bottom dock on phone and
 * tablet (Reset · Hidden (n) · Done). Esc leaves Edit mode.
 */
export function EditBar() {
  const t = useT();
  const touch = useIsTouchLayout();
  const editing = useLayout((s) => s.editing);
  const setEditing = useLayout((s) => s.setEditing);
  const show = useLayout((s) => s.show);
  const { hiddenList, title } = usePanels();

  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      // A drawer or menu closes first; Esc again leaves Edit mode.
      if (e.key === "Escape" && !document.querySelector('[role="dialog"], [role="menu"]'))
        setEditing(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, setEditing]);

  if (!editing) return null;
  const hidden = (
    <ActionMenu
      label={t.hiddenCount(hiddenList.length)}
      text={t.hiddenCount(hiddenList.length)}
      disabled={!hiddenList.length}
      items={hiddenList.map((k) => ({ label: t.showPanel(title(k)), onSelect: () => show(k) }))}
    />
  );
  const reset = (
    <Button variant="outline" onClick={resetLayout}>
      {t.reset}
    </Button>
  );

  if (touch) {
    return (
      <div
        role="toolbar"
        aria-label={t.edit}
        className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-border bg-background px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {reset}
        {hidden}
        <span className="flex-1" />
        <Button onClick={() => setEditing(false)}>{t.done}</Button>
      </div>
    );
  }

  return (
    <div
      role="toolbar"
      aria-label={t.edit}
      className="flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border px-3 py-1.5"
    >
      <span className="flex-1 text-xs text-muted-foreground">{t.editHint}</span>
      {hidden}
      {reset}
    </div>
  );
}
