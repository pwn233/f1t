import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { EyeOffIcon } from "lucide-react";
import { ActionMenu } from "@/components/files/ActionMenu";
import { useT } from "@/i18n/useT";
import { useLayout } from "@/store/layout";
import { panelIcon } from "./panel-icons";
import { usePanels } from "./usePanels";

/** The top bar's slot for Viewer actions (rendered from the lazy Viewer chunk). */
export const TOP_BAR_SLOT = "top-bar-slot";

/**
 * Hidden panels (SPEC §6): an eye-off button with a count, beside Settings, shown only when Panels
 * are hidden or the file offers extra field charts; it lists them to show or add.
 */
export function HiddenPanelsButton() {
  const t = useT();
  const show = useLayout((s) => s.show);
  const { hiddenList, title } = usePanels();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById(TOP_BAR_SLOT)), []);
  if (!slot || !hiddenList.length) return null;
  const n = hiddenList.length;
  return createPortal(
    <ActionMenu
      label={t.hiddenCount(n)}
      outline
      className="relative"
      icon={
        <>
          <EyeOffIcon aria-hidden="true" />
          <span
            aria-hidden="true"
            className="absolute -top-1.5 -right-1.5 flex size-4.5 items-center justify-center rounded-full bg-foreground text-[0.625rem] font-medium text-background tabular-nums"
          >
            {n}
          </span>
        </>
      }
      items={hiddenList.map((k) => {
        const Icon = panelIcon(k);
        return {
          label: t.showPanel(title(k)),
          icon: <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />,
          onSelect: () => show(k),
        };
      })}
    />,
    slot,
  );
}
