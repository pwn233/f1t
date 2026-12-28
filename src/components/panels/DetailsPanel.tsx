import { useScrollHint } from "@/hooks/useScrollHint";
import { useState, type CSSProperties, type ReactNode } from "react";
import { ChevronRightIcon } from "lucide-react";
import { FileDot, fileLetter } from "@/components/files/FileDot";
import { Segmented } from "@/components/shell/Segmented";
import { useT } from "@/i18n/useT";
import { formatDuration } from "@/lib/format";
import { displayUnit, distanceUnit } from "@/panels/units";
import type { VisibleFile } from "@/panels/visible";
import { useSettings } from "@/store/settings";
import { Panel } from "./Panel";

function Section({
  title,
  open,
  children,
}: {
  title: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="group border-t border-border first:border-t-0">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1 font-medium [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon
          className="size-4 transition-transform group-open:rotate-90"
          aria-hidden="true"
        />
        {title}
      </summary>
      <div className="pb-2">{children}</div>
    </details>
  );
}

const cell = "py-1 pr-3 whitespace-nowrap tabular-nums";

function Laps({ file }: { file: VisibleFile }) {
  const t = useT();
  const { units, tempUnit } = useSettings();
  const dist = distanceUnit(units);
  const speed = displayUnit("speed", { units, tempUnit, sport: file.activity.sport });
  const laps = file.activity.laps;
  return (
    <table className="w-full text-left text-xs">
      <thead className="text-muted-foreground">
        <tr>
          <th scope="col" className={cell}>
            {t.lap}
          </th>
          <th scope="col" className={cell}>
            {t.time}
          </th>
          <th scope="col" className={cell}>
            {dist.unit}
          </th>
          <th scope="col" className={cell}>
            {speed.unit}
          </th>
          <th scope="col" className={cell}>
            bpm
          </th>
          <th scope="col" className={cell}>
            W
          </th>
        </tr>
      </thead>
      <tbody>
        {laps.map((lap, i) => {
          const s = lap.avgSpeed === undefined ? NaN : speed.convert(lap.avgSpeed);
          return (
            <tr key={i} className="border-t border-border">
              <td className={cell}>{i + 1}</td>
              <td className={cell}>
                {lap.timerTime === undefined ? "–" : formatDuration(lap.timerTime)}
              </td>
              <td className={cell}>
                {lap.distance === undefined ? "–" : dist.format(dist.convert(lap.distance))}
              </td>
              <td className={cell}>{Number.isNaN(s) ? "–" : speed.format(s)}</td>
              <td className={cell}>{lap.avgHeartRate ?? "–"}</td>
              <td className={cell}>{lap.avgPower ?? "–"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Details (SPEC §4): collapsible Laps, Device and Raw messages sections. */
export function DetailsPanel({ files, style }: { files: VisibleFile[]; style?: CSSProperties }) {
  const t = useT();
  const hint = useScrollHint<HTMLElement>();
  const [rawId, setRawId] = useState(files[0]!.id);
  const raw = files.find((f) => f.id === rawId) ?? files[0]!;
  const single = files.length === 1;

  return (
    <Panel title={t.details} style={style}>
      <div
        tabIndex={0}
        ref={hint}
        className="scroll-hint focus-visible:ring-inset h-full overflow-y-auto rounded-sm pr-1 outline-none focus-visible:ring-2 focus-visible:ring-foreground"
      >
        <Section title={t.laps} open>
          {files.map((f) => (
            <div key={f.id} className="flex gap-2 py-1">
              {!single && <FileDot slot={f.slot} />}
              <div ref={hint} className="scroll-hint min-w-0 flex-1 overflow-x-auto">
                <Laps file={f} />
              </div>
            </div>
          ))}
        </Section>
        <Section title={t.device}>
          <ul className="flex flex-col gap-1">
            {files.map((f) => {
              const d = f.device;
              const parts = [
                d?.name ?? t.unknownDevice,
                d?.manufacturer,
                d?.serialNumber !== undefined ? `${t.serial} ${d.serialNumber}` : undefined,
                d?.softwareVersion !== undefined
                  ? `${t.softwareVersion} ${d.softwareVersion}`
                  : undefined,
              ].filter(Boolean);
              return (
                <li key={f.id} className="flex items-center gap-2">
                  {!single && <FileDot slot={f.slot} />}
                  <span className="text-xs">{parts.join(" · ")}</span>
                </li>
              );
            })}
          </ul>
        </Section>
        <Section title={t.rawMessages}>
          {!single && (
            <div className="mb-2">
              <Segmented
                label={t.rawFile}
                value={raw.id}
                onChange={setRawId}
                options={files.map((f) => ({ value: f.id, label: fileLetter(f.slot) }))}
              />
            </div>
          )}
          <table className="text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th scope="col" className={cell}>
                  {t.message}
                </th>
                <th scope="col" className={cell}>
                  {t.count}
                </th>
              </tr>
            </thead>
            <tbody>
              {(raw.messages ?? []).map((m) => (
                <tr key={m.name} className="border-t border-border">
                  <td className={cell}>{m.name}</td>
                  <td className={cell}>{m.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      </div>
    </Panel>
  );
}
