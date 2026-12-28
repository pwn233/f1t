// Visible files and the Baseline (SPEC §3).
import type { OpenFile } from "@/store/files";
import type { Activity } from "@/fit/model";

export type VisibleFile = OpenFile & { activity: Activity };

/** Ready, not hidden, in list order. */
export function visibleFiles(files: OpenFile[]): VisibleFile[] {
  return files.filter((f): f is VisibleFile => f.status === "ready" && !f.hidden && !!f.activity);
}

/** The Primary file when visible, otherwise the next Visible file in list order. */
export function baselineOf(visible: VisibleFile[], primaryId?: string): VisibleFile | undefined {
  return visible.find((f) => f.id === primaryId) ?? visible[0];
}
