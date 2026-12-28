import { Tip } from "@/components/ui/tooltip";
import { useRef, useState, type Ref } from "react";
import {
  ArrowLeftRightIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  EllipsisIcon,
  EyeOffIcon,
  PlusIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FileIssue } from "@/fit/model";
import { fileLine, friendlyLabel, shortDistance } from "@/files/label";
import { useDelayed } from "@/hooks/useDelayed";
import { useT } from "@/i18n/useT";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";
import { displayOrder, MAX_FILES, useFiles, type OpenFile } from "@/store/files";
import { ActionMenu } from "./ActionMenu";
import { FileDot } from "./FileDot";

function useIssueText() {
  const t = useT();
  return (issue: FileIssue) =>
    issue.kind === "truncated" ? t.incomplete(formatDuration(issue.endsAt)) : t.checksum;
}

/** Label lines for one Open file: friendly label, raw filename secondary, tags and row ⚠. */
function FileText({ file, primary }: { file: OpenFile; primary?: boolean }) {
  const t = useT();
  const { lang, units } = useSettings();
  const issueText = useIssueText();
  const late = useDelayed(file.status === "reading", 300);
  return (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className="truncate font-medium">
          {file.activity
            ? file.sample
              ? [
                  t.sampleLabel,
                  t.sampleRoute,
                  file.activity.stats.distance &&
                    shortDistance(file.activity.stats.distance.value, units),
                ]
                  .filter(Boolean)
                  .join(" · ")
              : friendlyLabel(file.activity, lang, units)
            : file.name}
        </span>
        {primary && (
          <span className="rounded-sm border border-border px-1.5 text-xs text-muted-foreground">
            {t.primary}
          </span>
        )}
        {file.hidden && (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <EyeOffIcon className="size-3.5" aria-hidden="true" />
            {t.hidden}
          </span>
        )}
      </div>
      <div className="truncate text-xs text-muted-foreground">
        {late
          ? t.reading
          : file.sample
            ? `${file.name} · ${t.sampleCredit}`
            : fileLine(file.name, file.activity, lang)}
      </div>
      {file.issues.map((issue) => (
        <div
          key={issue.kind}
          className="mt-1 inline-flex items-center gap-1 rounded-sm bg-warning-surface px-1.5 py-0.5 text-xs text-warning"
        >
          <TriangleAlertIcon className="size-3.5" aria-hidden="true" />
          {issueText(issue)}
        </div>
      ))}
    </div>
  );
}

interface CardProps {
  onAdd: () => void;
  onReplace: (id: string) => void;
}

/** The File card (SPEC §2.1): one header for one file; collapsible list for 2+. */
export function FileCard({ ref }: { ref?: Ref<HTMLElement> }) {
  const t = useT();
  const files = useFiles((s) => s.files);
  const primaryId = useFiles((s) => s.primaryId);
  const addFiles = useFiles((s) => s.addFiles);
  const replace = useFiles((s) => s.replace);
  const [expanded, setExpanded] = useState(false);
  const addInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<string | undefined>(undefined);

  const onAdd = () => addInput.current?.click();
  const onReplace = (id: string) => {
    replaceTarget.current = id;
    replaceInput.current?.click();
  };
  const ordered = displayOrder(files, primaryId);
  const props: CardProps = { onAdd, onReplace };

  return (
    <section
      ref={ref}
      aria-labelledby="open-files-title"
      className="rounded-md border border-border"
    >
      <h1 id="open-files-title" className="sr-only">
        {t.openFiles}
      </h1>
      {files.length === 1 ? (
        <SingleFile file={files[0]!} {...props} />
      ) : expanded ? (
        <>
          <button
            type="button"
            aria-expanded="true"
            onClick={() => setExpanded(false)}
            className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted"
          >
            <Dots files={ordered} />
            <span className="flex-1 font-medium">{t.filesOpen(files.length)}</span>
            <ChevronUpIcon className="size-4 text-muted-foreground" aria-hidden="true" />
          </button>
          <ul className="divide-y divide-border border-t border-border">
            {ordered.map((f) => (
              <FileRow key={f.id} file={f} primary={f.id === primaryId} {...props} />
            ))}
            {files.length < MAX_FILES && (
              <li>
                <Button variant="ghost" className="h-12 w-full rounded-none" onClick={onAdd}>
                  {t.addToCompare}
                </Button>
              </li>
            )}
          </ul>
        </>
      ) : (
        <button
          type="button"
          aria-expanded="false"
          onClick={() => setExpanded(true)}
          className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted"
        >
          <FileDot slot={ordered[0]!.slot} />
          <FileText file={ordered[0]!} />
          <span className="flex shrink-0 items-center gap-1.5 rounded-sm border border-border px-1.5 py-0.5 text-xs">
            <Dots files={ordered.slice(1)} small />
            {t.moreFiles(files.length - 1)}
          </span>
          <ChevronDownIcon className="size-4 text-muted-foreground" aria-hidden="true" />
        </button>
      )}
      <input
        ref={addInput}
        type="file"
        accept=".fit"
        multiple
        hidden
        data-testid="add-input"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (list.length) void addFiles(list);
        }}
      />
      <input
        ref={replaceInput}
        type="file"
        accept=".fit"
        hidden
        data-testid="replace-input"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file && replaceTarget.current) void replace(replaceTarget.current, file);
        }}
      />
    </section>
  );
}

function Dots({ files, small }: { files: OpenFile[]; small?: boolean }) {
  return (
    <span className="flex -space-x-1">
      {files.map((f) => (
        <FileDot key={f.id} slot={f.slot} className={cn(small && "size-4 text-[0.6rem]")} />
      ))}
    </span>
  );
}

/** One file: not clickable; inline ⇄ Change, × Remove, + Add. */
function SingleFile({ file, onAdd, onReplace }: { file: OpenFile } & CardProps) {
  const t = useT();
  const remove = useFiles((s) => s.remove);
  return (
    <div className="flex min-h-14 items-center gap-3 py-2 pr-1 pl-3">
      <FileDot slot={file.slot} ink />
      <FileText file={file} />
      <div className="flex shrink-0 items-center">
        <Tip label={t.change}>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.change}
            onClick={() => onReplace(file.id)}
          >
            <ArrowLeftRightIcon aria-hidden="true" />
          </Button>
        </Tip>
        <Tip label={t.remove}>
          <Button variant="ghost" size="icon" aria-label={t.remove} onClick={() => remove(file.id)}>
            <XIcon aria-hidden="true" />
          </Button>
        </Tip>
        <Tip label={t.add}>
          <Button variant="ghost" size="icon" aria-label={t.add} onClick={onAdd}>
            <PlusIcon aria-hidden="true" />
          </Button>
        </Tip>
      </div>
    </div>
  );
}

/** A row in the expanded list, with its ⋯ menu: Replace, Show/Hide, Make primary, Remove. */
function FileRow({ file, primary, onReplace }: { file: OpenFile; primary: boolean } & CardProps) {
  const t = useT();
  const { remove, toggleHidden, makePrimary } = useFiles.getState();
  return (
    <li className="flex min-h-14 items-center gap-3 py-2 pr-1 pl-3">
      <FileDot slot={file.slot} />
      <FileText file={file} primary={primary} />
      <ActionMenu
        label={t.fileActions(file.name)}
        icon={<EllipsisIcon aria-hidden="true" />}
        items={[
          { label: t.replace, onSelect: () => onReplace(file.id) },
          { label: file.hidden ? t.show : t.hide, onSelect: () => toggleHidden(file.id) },
          { label: t.makePrimary, onSelect: () => makePrimary(file.id), disabled: primary },
          { label: t.remove, onSelect: () => remove(file.id) },
        ]}
      />
    </li>
  );
}
