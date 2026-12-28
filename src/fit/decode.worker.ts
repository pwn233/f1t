/// <reference lib="webworker" />
// The decode Worker: FIT bytes in (transferred), activity model out (columns transferred).
import { decodeFit } from "./decode";
import { transferables } from "./model";
import type { DecodeRequest, DecodeResponse } from "./client";

declare const self: DedicatedWorkerGlobalScope;

self.onmessage = async (e: MessageEvent<DecodeRequest>) => {
  const { id, buf } = e.data;
  let response: DecodeResponse;
  try {
    response = { id, result: await decodeFit(buf) };
  } catch (err) {
    response = {
      id,
      result: {
        ok: false,
        error: { kind: "unreadable", detail: err instanceof Error ? err.message : String(err) },
      },
    };
  }
  self.postMessage(response, transferables(response.result));
};
