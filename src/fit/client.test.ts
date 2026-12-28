import { describe, expect, it } from "vitest";
import { loadFixture } from "@/test/fixtures";
import { createDecoder, type DecodeRequest, type DecodeResponse, type WorkerLike } from "./client";
import { decodeFit } from "./decode";

/** Runs the adapter in-process, as the real Worker would. */
class FakeWorker implements WorkerLike {
  static made = 0;
  terminated = false;
  private onMessage?: (e: MessageEvent<DecodeResponse>) => void;
  private onError?: (e: ErrorEvent) => void;
  private readonly crash: boolean;
  constructor(crash = false) {
    this.crash = crash;
    FakeWorker.made++;
  }
  addEventListener(type: "message", l: (e: MessageEvent<DecodeResponse>) => void): void;
  addEventListener(type: "error", l: (e: ErrorEvent) => void): void;
  addEventListener(type: "message" | "error", l: (e: never) => void): void {
    if (type === "message") this.onMessage = l as (e: MessageEvent<DecodeResponse>) => void;
    else this.onError = l as (e: ErrorEvent) => void;
  }
  postMessage({ id, buf }: DecodeRequest, transfer: Transferable[]): void {
    expect(transfer).toEqual([buf]);
    if (this.crash) {
      queueMicrotask(() => this.onError?.({ message: "boom" } as ErrorEvent));
      return;
    }
    void decodeFit(buf).then((result) =>
      this.onMessage?.({ data: { id, result } } as MessageEvent<DecodeResponse>),
    );
  }
  terminate(): void {
    this.terminated = true;
  }
}

describe("decode client", () => {
  it("decodes through one lazily started worker", async () => {
    FakeWorker.made = 0;
    const d = createDecoder(() => new FakeWorker());
    expect(FakeWorker.made).toBe(0);
    const [a, b] = await Promise.all([
      d.decode(loadFixture("ride.fit")),
      d.decode(loadFixture("not-fit.fit")),
    ]);
    expect(a.ok).toBe(true);
    expect(b).toEqual({ ok: false, error: { kind: "not-fit" } });
    expect(FakeWorker.made).toBe(1);
    d.dispose();
  });

  it("fails jobs in flight when the worker crashes, then starts a fresh one", async () => {
    const workers: FakeWorker[] = [];
    let crash = true;
    const d = createDecoder(() => {
      const w = new FakeWorker(crash);
      workers.push(w);
      return w;
    });
    await expect(d.decode(loadFixture("ride.fit"))).rejects.toThrow("boom");
    expect(workers[0]!.terminated).toBe(true);
    crash = false;
    expect((await d.decode(loadFixture("run.fit"))).ok).toBe(true);
    expect(workers).toHaveLength(2);
  });

  it("rejects pending jobs on dispose", async () => {
    const d = createDecoder(() => new FakeWorker());
    const job = d.decode(loadFixture("ride.fit"));
    d.dispose();
    await expect(job).rejects.toThrow("disposed");
  });
});

describe("warm", () => {
  it("starts the worker once, before the first decode", async () => {
    FakeWorker.made = 0;
    const d = createDecoder(() => new FakeWorker());
    d.warm();
    d.warm();
    expect(FakeWorker.made).toBe(1);
    expect((await d.decode(loadFixture("ride.fit"))).ok).toBe(true);
    expect(FakeWorker.made).toBe(1);
  });
});
