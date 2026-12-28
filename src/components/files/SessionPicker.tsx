import { useScrollHint } from "@/hooks/useScrollHint";
import { useState, type ReactNode, type RefObject } from "react";
import { Popover } from "@base-ui/react/popover";
import { Button } from "@/components/ui/button";
import {
  Modal,
  ModalContent,
  ModalDescription,
  ModalHeader,
  ModalTitle,
} from "@/components/ui/modal";
import type { Activity } from "@/fit/model";
import { shortDistance } from "@/files/label";
import { useIsTouchLayout } from "@/hooks/useMediaQuery";
import { sportName } from "@/i18n/messages";
import { useT } from "@/i18n/useT";
import { formatDuration } from "@/lib/format";
import { useSettings } from "@/store/settings";
import { useFiles, type PickRequest } from "@/store/files";

/**
 * Multisport session picker (SPEC §7): several sessions of one sport, within the max.
 * A popover by the File card on desktop, a bottom drawer on touch.
 */
export function SessionPicker({ anchor }: { anchor: RefObject<HTMLElement | null> }) {
  const pick = useFiles((s) => s.pick);
  const touch = useIsTouchLayout();
  if (!pick) return null;
  // Keyed by file name so a second multisport file starts with a clean selection.
  return <Picker key={pick.name} pick={pick} touch={touch} anchor={anchor} />;
}

function Picker({
  pick,
  touch,
  anchor,
}: {
  pick: PickRequest;
  touch: boolean;
  anchor: RefObject<HTMLElement | null>;
}) {
  const t = useT();
  const hint = useScrollHint<HTMLElement>();
  const [chosen, setChosen] = useState<number[]>([]);
  const close = (open: boolean) => {
    if (!open) pick.resolve([]);
  };

  const body = (
    <PickerBody pick={pick} chosen={chosen} setChosen={setChosen}>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => pick.resolve([])}>
          {t.cancel}
        </Button>
        <Button disabled={!chosen.length} onClick={() => pick.resolve(chosen)}>
          {t.addSessions(chosen.length)}
        </Button>
      </div>
    </PickerBody>
  );

  if (touch) {
    return (
      <Modal open onOpenChange={close}>
        <ModalContent>
          <ModalHeader>
            <ModalTitle>{t.pickSessions}</ModalTitle>
            <ModalDescription>
              {pick.name} · {t.pickSessionsHint(pick.max)}
            </ModalDescription>
          </ModalHeader>
          <div ref={hint} className="scroll-hint min-h-0 overflow-y-auto px-4">
            {body}
          </div>
        </ModalContent>
      </Modal>
    );
  }

  return (
    <Popover.Root open onOpenChange={close}>
      <Popover.Portal>
        <Popover.Positioner
          anchor={anchor}
          side="bottom"
          align="start"
          sideOffset={6}
          className="z-50"
        >
          <Popover.Popup className="w-[min(26rem,calc(100vw-2rem))] rounded-md border border-border bg-popover p-4 text-popover-foreground outline-none">
            <Popover.Title className="font-medium">{t.pickSessions}</Popover.Title>
            <Popover.Description className="mb-3 text-xs text-muted-foreground">
              {pick.name} · {t.pickSessionsHint(pick.max)}
            </Popover.Description>
            {body}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function PickerBody({
  pick,
  chosen,
  setChosen,
  children,
}: {
  pick: PickRequest;
  chosen: number[];
  setChosen: (c: number[]) => void;
  children: ReactNode;
}) {
  const { lang, units } = useSettings();
  // The sport is set by the open files, else by the first session picked.
  const sport = pick.sport ?? pick.activities.find((a) => chosen.includes(a.sessionIndex))?.sport;
  const allowed = (a: Activity) =>
    a.sport !== "transition" &&
    (!sport || a.sport === sport) &&
    (chosen.length < pick.max || chosen.includes(a.sessionIndex));

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
        {pick.activities.map((a) => {
          const on = chosen.includes(a.sessionIndex);
          const dist = a.stats.distance?.value;
          const time = a.stats.movingTime?.value ?? a.stats.timerTime?.value;
          return (
            <li key={a.sessionIndex}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 has-disabled:cursor-default has-disabled:text-muted-foreground">
                <input
                  type="checkbox"
                  className="size-4 accent-foreground"
                  checked={on}
                  disabled={!on && !allowed(a)}
                  onChange={() =>
                    setChosen(
                      on ? chosen.filter((i) => i !== a.sessionIndex) : [...chosen, a.sessionIndex],
                    )
                  }
                />
                <span className="flex-1">
                  {a.sessionIndex + 1}. {sportName(a.sport, lang).label}
                </span>
                <span className="text-xs tabular-nums">
                  {[
                    dist ? shortDistance(dist, units) : undefined,
                    time ? formatDuration(time) : undefined,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {children}
    </div>
  );
}
