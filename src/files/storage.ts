// Open files in IndexedDB (SPEC §3 Persistence, §10 State): FIT bytes per Open file, plus one
// record describing the list. Every call fails soft: without IndexedDB the app still works, it
// just doesn't restore.

const DB_NAME = "f1t:files";
const BYTES = "bytes";
const META = "meta";
const STATE_KEY = "open";

/** One Open file as stored: enough to decode it again and put it back where it was. */
export interface StoredEntry {
  id: string;
  name: string;
  sessionIndex: number;
  slot: number;
  hidden: boolean;
  /** The bundled sample ride (labelled as such, SPEC §11). */
  sample?: boolean;
}

export interface StoredState {
  /** True while the Viewer shows these files; false keeps them as "Last opened" on Landing. */
  open: boolean;
  entries: StoredEntry[];
  primaryId?: string;
}

export interface FileStorage {
  loadState(): Promise<StoredState | undefined>;
  saveState(state: StoredState): Promise<void>;
  loadBytes(id: string): Promise<ArrayBuffer | undefined>;
  saveBytes(id: string, bytes: ArrayBuffer): Promise<void>;
  /** Delete stored bytes whose id is not in `keep`. */
  prune(keep: ReadonlySet<string>): Promise<void>;
  clear(): Promise<void>;
}

const done = (req: IDBRequest | IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    if ("oncomplete" in req) {
      req.oncomplete = () => resolve();
      req.onerror = () => reject(req.error);
      req.onabort = () => reject(req.error);
    } else {
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    }
  });

const result = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

export function createIdbStorage(
  factory: () => IDBFactory | undefined = () => globalThis.indexedDB,
): FileStorage {
  let db: Promise<IDBDatabase> | undefined;

  const open = () =>
    (db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const idb = factory();
      if (!idb) return reject(new Error("IndexedDB unavailable"));
      const req = idb.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(BYTES);
        req.result.createObjectStore(META);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).catch((e: unknown) => {
      db = undefined;
      throw e;
    }));

  const tx = async (stores: string[], mode: IDBTransactionMode) =>
    (await open()).transaction(stores, mode);

  const soft =
    <A extends unknown[], R>(fn: (...a: A) => Promise<R>, fallback: R) =>
    async (...a: A): Promise<R> => {
      try {
        return await fn(...a);
      } catch {
        return fallback;
      }
    };

  return {
    loadState: soft(async () => {
      const t = await tx([META], "readonly");
      return (await result(t.objectStore(META).get(STATE_KEY))) as StoredState | undefined;
    }, undefined),
    saveState: soft(async (state: StoredState) => {
      const t = await tx([META], "readwrite");
      t.objectStore(META).put(state, STATE_KEY);
      await done(t);
    }, undefined),
    loadBytes: soft(async (id: string) => {
      const t = await tx([BYTES], "readonly");
      return (await result(t.objectStore(BYTES).get(id))) as ArrayBuffer | undefined;
    }, undefined),
    saveBytes: soft(async (id: string, bytes: ArrayBuffer) => {
      const t = await tx([BYTES], "readwrite");
      t.objectStore(BYTES).put(bytes, id);
      await done(t);
    }, undefined),
    prune: soft(async (keep: ReadonlySet<string>) => {
      const t = await tx([BYTES], "readwrite");
      const store = t.objectStore(BYTES);
      const keys = (await result(store.getAllKeys())) as string[];
      for (const k of keys) if (!keep.has(k)) store.delete(k);
      await done(t);
    }, undefined),
    clear: soft(async () => {
      const t = await tx([BYTES, META], "readwrite");
      t.objectStore(BYTES).clear();
      t.objectStore(META).clear();
      await done(t);
    }, undefined),
  };
}
