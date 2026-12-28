// Open files (SPEC §3): add/replace/remove, Primary file, Show/Hide, colour slots, IndexedDB
// restore, and the toasts for what wasn't added (SPEC §7).
import { create } from "zustand";
import { createDecoder } from "@/fit/client";
import type {
  Activity,
  DecodeError,
  DecodeResult,
  Device,
  FileIssue,
  MessageCount,
} from "@/fit/model";
import { fileTypeName, messages, sportName, type Messages } from "@/i18n/messages";
import {
  createIdbStorage,
  type FileStorage,
  type StoredEntry,
  type StoredState,
} from "@/files/storage";
import { notify, type Notice } from "@/lib/toast";
import { useSettings } from "./settings";

export const MAX_FILES = 4;

export interface OpenFile {
  id: string;
  name: string;
  /** Which session of the file this is (multisport files can give several Open files). */
  sessionIndex: number;
  /** Colour and letter: 0 = A … 3 = D. Stable while open. */
  slot: number;
  hidden: boolean;
  /** The bundled sample ride (labelled as such, SPEC §11). */
  sample?: boolean;
  status: "reading" | "ready";
  activity?: Activity;
  device?: Device;
  issues: FileIssue[];
  messages?: MessageCount[];
}

/** A multisport file waiting for the user to pick sessions (SPEC §7). */
export interface PickRequest {
  name: string;
  activities: Activity[];
  max: number;
  /** The sport of the files already open, if any: other sports can't be picked. */
  sport?: string;
  resolve: (sessionIndices: number[]) => void;
}

interface FilesState {
  files: OpenFile[];
  primaryId?: string;
  pick?: PickRequest;
  /** The last set of files, for Landing's "Last opened · Reopen". */
  recent?: StoredState;
  init(): Promise<void>;
  addFiles(list: File[], opts?: { sample?: boolean }): Promise<void>;
  replace(id: string, file: File): Promise<void>;
  remove(id: string): void;
  toggleHidden(id: string): void;
  makePrimary(id: string): void;
  reopen(): Promise<void>;
  /** Forget everything in memory (tests). */
  reset(): void;
}

interface Deps {
  decode: (buf: ArrayBuffer) => Promise<DecodeResult>;
  storage: FileStorage;
  notify: (n: Notice) => void;
  newId: () => string;
}

let decoder: ReturnType<typeof createDecoder> | undefined;
const defaults = (): Deps => ({
  decode: (buf) => (decoder ??= createDecoder()).decode(buf),
  storage: createIdbStorage(),
  notify,
  newId: () => crypto.randomUUID(),
});
let deps: Deps | undefined;
let decodeSwapped = false;
const d = () => (deps ??= defaults());

/** Load the decoder Worker ahead of the first file (idle time on Landing). */
export function warmDecoder(): void {
  // Nothing to warm without Workers, or when decoding was swapped (tests decode in-process).
  if (typeof Worker === "undefined" || decodeSwapped) return;
  const dec = (decoder ??= createDecoder());
  dec.warm();
  // A first parse in a fresh Worker runs cold (several times slower); decoding the bundled,
  // precached sample once in the background means the user's first file opens at full speed.
  void fetch(`${import.meta.env.BASE_URL}sample-ride.fit`)
    .then((r) => (r.ok ? r.arrayBuffer() : undefined))
    .then((buf) => buf && dec.decode(buf))
    .catch(() => {});
}

/** Swap decoding, storage or toasts (tests). */
export function configureFiles(over: Partial<Deps>): void {
  if (over.decode) decodeSwapped = true;
  deps = { ...d(), ...over };
}

const t = (): Messages => messages[useSettings.getState().lang];

/** The sport of the open files. "generic" (e.g. a truncated file with no session) is unknown and matches any sport. */
export const sportOf = (files: OpenFile[], except?: string) =>
  files.find((f) => f.id !== except && f.activity && f.activity.sport !== "generic")?.activity!
    .sport;

const freeSlot = (files: OpenFile[]) => {
  const used = new Set(files.map((f) => f.slot));
  let s = 0;
  while (used.has(s)) s++;
  return s;
};

function errorText(name: string, e: DecodeError): string {
  const m = t();
  switch (e.kind) {
    case "not-fit":
      return m.notFit(name);
    case "not-activity":
      return m.notActivity(name, fileTypeName(e.fileType));
    case "empty":
      return m.noData(name);
    case "unreadable":
      return m.unreadable(name);
  }
}

const toEntry = (f: OpenFile): StoredEntry => ({
  id: f.id,
  name: f.name,
  sessionIndex: f.sessionIndex,
  slot: f.slot,
  hidden: f.hidden,
  ...(f.sample ? { sample: true } : {}),
});

const fill = (
  row: OpenFile,
  a: Activity,
  file: Extract<DecodeResult, { ok: true }>["file"],
): OpenFile => ({
  ...row,
  status: "ready",
  sessionIndex: a.sessionIndex,
  activity: a,
  device: file.device,
  issues: file.issues,
  messages: file.messages,
});

export const useFiles = create<FilesState>()((set, get) => {
  const patch = (id: string, fn: (f: OpenFile) => OpenFile) =>
    set((s) => ({ files: s.files.map((f) => (f.id === id ? fn(f) : f)) }));

  const dropRow = (id: string) =>
    set((s) => {
      const files = s.files.filter((f) => f.id !== id);
      return { files, primaryId: s.primaryId === id ? files[0]?.id : s.primaryId };
    });

  /** The last non-empty set, kept so removing everything leaves "Last opened". */
  let lastState: StoredState | undefined;
  let started: Promise<void> | undefined;

  const persist = () => {
    const { files, primaryId } = get();
    const ready = files.filter((f) => f.status === "ready");
    if (files.some((f) => f.status === "reading")) return; // wait until the set settles
    if (ready.length) {
      lastState = { open: true, entries: ready.map(toEntry), primaryId };
      set({ recent: undefined });
      void d().storage.saveState(lastState);
    } else if (lastState) {
      const recent = { ...lastState, open: false };
      set({ recent });
      void d().storage.saveState(recent);
    }
  };

  const requestPick = (req: Omit<PickRequest, "resolve">) =>
    new Promise<number[]>((resolve) =>
      set({
        pick: {
          ...req,
          resolve: (indices) => {
            set({ pick: undefined });
            resolve(indices);
          },
        },
      }),
    );

  /**
   * Decode `file` into the reading row `rowId`. Returns a rejection message, or undefined when
   * the file was added (or the user cancelled the session picker).
   */
  const admit = async (
    file: File,
    rowId: string,
    replacing: boolean,
  ): Promise<string | undefined> => {
    const bytes = await file.arrayBuffer();
    const r = await d().decode(bytes.slice(0));
    const giveUp = (msg?: string) => {
      if (!replacing) dropRow(rowId);
      return msg;
    };
    if (!r.ok) return giveUp(errorText(file.name, r.error));

    const all = r.file.activities;
    const sport = sportOf(get().files, rowId);
    const candidates = all.filter((a) => a.sport !== "transition");
    let chosen: Activity[];
    if (candidates.length <= 1) chosen = [candidates[0] ?? all[0]!];
    else {
      const max = replacing ? 1 : 1 + MAX_FILES - get().files.length;
      const picked = await requestPick({ name: file.name, activities: all, max, sport });
      if (!picked.length) return giveUp();
      chosen = picked.map((i) => all[i]!);
    }

    const first = chosen[0]!;
    if (sport && first.sport !== "generic" && first.sport !== sport) {
      const m = t();
      const lang = useSettings.getState().lang;
      return giveUp(
        m.otherSport(file.name, sportName(first.sport, lang).noun, sportName(sport, lang).noun),
      );
    }

    patch(rowId, (row) => ({ ...fill(row, first, r.file), name: file.name }));
    void d().storage.saveBytes(rowId, bytes);
    for (const a of chosen.slice(1)) {
      const id = d().newId();
      set((s) => {
        const files = [...s.files];
        const at = files.findIndex((f) => f.id === rowId);
        const row: OpenFile = {
          id,
          name: file.name,
          sessionIndex: 0,
          slot: freeSlot(files),
          hidden: false,
          status: "reading",
          issues: [],
        };
        files.splice(at + 1, 0, fill(row, a, r.file));
        return { files };
      });
      void d().storage.saveBytes(id, bytes);
    }
    return undefined;
  };

  const report = (rejected: string[], count: number) => {
    if (!rejected.length) return;
    d().notify(
      rejected.length === 1
        ? { title: rejected[0]! }
        : { title: t().notAddedCount(count), details: rejected },
    );
  };

  const restore = async (state: StoredState) => {
    const entries = state.entries;
    set({
      recent: undefined,
      primaryId: state.primaryId ?? entries[0]?.id,
      files: entries.map((e) => ({ ...e, status: "reading", issues: [] })),
    });
    try {
      for (const e of entries) {
        const bytes = await d().storage.loadBytes(e.id);
        if (!bytes) throw new Error("missing bytes");
        const r = await d().decode(bytes.slice(0));
        const a = r.ok
          ? r.file.activities.find((x) => x.sessionIndex === e.sessionIndex)
          : undefined;
        if (!r.ok || !a) throw new Error("not decodable");
        patch(e.id, (row) => fill(row, a, r.file));
      }
      void d().storage.prune(new Set(entries.map((e) => e.id)));
      persist();
    } catch {
      // SPEC §7: back to Landing, one toast, and delete the stored data that failed.
      lastState = undefined;
      set({ files: [], primaryId: undefined, recent: undefined });
      void d().storage.clear();
      d().notify({ title: t().restoreFailed });
    }
  };

  return {
    files: [],

    init() {
      // Once per page load, even under StrictMode's double effects.
      return (started ??= (async () => {
        const state = await d().storage.loadState();
        if (!state?.entries.length || get().files.length) return;
        lastState = { ...state, open: true };
        if (state.open) await restore(state);
        else {
          set({ recent: state });
          void d().storage.prune(new Set(state.entries.map((e) => e.id)));
        }
      })());
    },

    reset() {
      lastState = undefined;
      started = undefined;
      set({ files: [], primaryId: undefined, pick: undefined, recent: undefined });
    },

    async reopen() {
      const recent = get().recent;
      if (recent) await restore(recent);
    },

    async addFiles(list, opts = {}) {
      const queue: { file: File; id: string }[] = [];
      let overflow = 0;
      for (const file of list) {
        if (get().files.length >= MAX_FILES) {
          overflow++;
          continue;
        }
        const id = d().newId();
        set((s) => ({
          files: [
            ...s.files,
            {
              id,
              name: file.name,
              sessionIndex: 0,
              slot: freeSlot(s.files),
              hidden: false,
              ...(opts.sample ? { sample: true } : {}),
              status: "reading",
              issues: [],
            },
          ],
          primaryId: s.primaryId ?? id,
        }));
        queue.push({ file, id });
      }
      const rejected: string[] = [];
      for (const { file, id } of queue) {
        const msg = await admit(file, id, false);
        if (msg) rejected.push(msg);
      }
      if (overflow) rejected.push(t().overMax(overflow));
      report(rejected, rejected.length - (overflow ? 1 : 0) + overflow);
      persist();
    },

    async replace(id, file) {
      const before = get().files.find((f) => f.id === id);
      if (!before) return;
      patch(id, (f) => ({ ...f, status: "reading" }));
      const msg = await admit(file, id, true);
      if (msg) {
        patch(id, () => before);
        report([msg], 1);
      }
      persist();
    },

    remove(id) {
      const { files, primaryId } = get();
      const at = files.findIndex((f) => f.id === id);
      const row = files[at];
      if (!row) return;
      const rest = files.filter((f) => f.id !== id);
      const wasPrimary = primaryId === id;
      // Removing the Primary file promotes the next file in list order.
      set({ files: rest, primaryId: wasPrimary ? (rest[at] ?? rest[0])?.id : primaryId });
      persist();
      d().notify({
        title: t().removed(row.name),
        action: {
          label: t().undo,
          run: () => {
            const now = get().files;
            if (now.length >= MAX_FILES || now.some((f) => f.id === id)) return;
            const slot = now.some((f) => f.slot === row.slot) ? freeSlot(now) : row.slot;
            const files = [...now];
            files.splice(Math.min(at, files.length), 0, { ...row, slot });
            set((s) => ({ files, primaryId: wasPrimary || !s.primaryId ? id : s.primaryId }));
            persist();
          },
        },
      });
    },

    toggleHidden(id) {
      patch(id, (f) => ({ ...f, hidden: !f.hidden }));
      persist();
    },

    makePrimary(id) {
      set({ primaryId: id });
      persist();
    },
  };
});

/** Files in display order: the Primary file first, then the rest in list order. */
export function displayOrder(files: OpenFile[], primaryId?: string): OpenFile[] {
  const primary = files.find((f) => f.id === primaryId);
  return primary ? [primary, ...files.filter((f) => f !== primary)] : files;
}
