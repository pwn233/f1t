// Main-thread side of the decode Worker. The parser lives only in the Worker chunk, which loads on
// the first decode, so it never counts against first-load JS (SPEC §1).
import type { DecodeResult } from "./model";

export interface DecodeRequest {
  id: number;
  buf: ArrayBuffer;
}
export interface DecodeResponse {
  id: number;
  result: DecodeResult;
}

/** The slice of Worker the client uses, so tests can pass an in-process fake. */
export interface WorkerLike {
  postMessage(message: DecodeRequest, transfer: Transferable[]): void;
  addEventListener(type: "message", listener: (e: MessageEvent<DecodeResponse>) => void): void;
  addEventListener(type: "error", listener: (e: ErrorEvent) => void): void;
  terminate(): void;
}

export interface Decoder {
  /** Decode FIT bytes. The buffer is transferred to the Worker and unusable afterwards. */
  decode(buf: ArrayBuffer): Promise<DecodeResult>;
  dispose(): void;
  /** Start the Worker ahead of the first file, so opening one is quick (SPEC §9). */
  warm(): void;
}

const spawn = (): WorkerLike =>
  new Worker(new URL("./decode.worker.ts", import.meta.url), {
    type: "module",
    name: "f1t-decode",
  });

export function createDecoder(makeWorker: () => WorkerLike = spawn): Decoder {
  let worker: WorkerLike | undefined;
  let seq = 0;
  const pending = new Map<
    number,
    { resolve: (r: DecodeResult) => void; reject: (e: Error) => void }
  >();

  const start = (): WorkerLike => {
    const w = makeWorker();
    w.addEventListener("message", (e) => {
      const job = pending.get(e.data.id);
      pending.delete(e.data.id);
      job?.resolve(e.data.result);
    });
    w.addEventListener("error", (e) => {
      // A crashed Worker fails every job in flight; the next decode starts a fresh one.
      const err = new Error(e.message || "decode worker failed");
      for (const job of pending.values()) job.reject(err);
      pending.clear();
      w.terminate();
      if (worker === w) worker = undefined;
    });
    return w;
  };

  return {
    decode(buf) {
      worker ??= start();
      const id = ++seq;
      const w = worker;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        w.postMessage({ id, buf }, [buf]);
      });
    },
    warm() {
      worker ??= start();
    },
    dispose() {
      worker?.terminate();
      worker = undefined;
      for (const job of pending.values()) job.reject(new Error("decoder disposed"));
      pending.clear();
    },
  };
}
