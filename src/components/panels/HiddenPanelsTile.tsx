import { ActionMenu } from "@/components/files/ActionMenu";
import { useT } from "@/i18n/useT";
import { useLayout } from "@/store/layout";
import { usePanels } from "./usePanels";

/**
 * After the last Panel (SPEC §6): a dashed "Hidden panels (n)" tile, shown only when Panels are
 * hidden or the file offers extra field charts; it lists them to show or add.
 */
export function HiddenPanelsTile() {
  const t = useT();
  const show = useLayout((s) => s.show);
  const { hiddenList, title } = usePanels();
  if (!hiddenList.length) return null;
  return (
    <ActionMenu
      label={t.hiddenCount(hiddenList.length)}
      text={t.hiddenCount(hiddenList.length)}
      className="h-14 w-full border-dashed text-muted-foreground"
      fullWidth
      items={hiddenList.map((k) => ({ label: t.showPanel(title(k)), onSelect: () => show(k) }))}
    />
  );
}
