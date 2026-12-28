import { afterEach, describe, expect, it, vi } from "vitest";
import { listenForLaunchFiles, takeSharedFiles } from "./incoming";

afterEach(() => {
  history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
});

describe("files opened with f1t (launchQueue)", () => {
  it("hands launched files over, and ignores browsers without the API", async () => {
    let consumer: ((p: { files: { getFile(): Promise<File> }[] }) => void) | undefined;
    vi.stubGlobal("launchQueue", { setConsumer: (c: typeof consumer) => (consumer = c) });
    const onFiles = vi.fn();
    listenForLaunchFiles(onFiles);
    const file = new File(["x"], "ride.fit");
    consumer!({ files: [{ getFile: async () => file }] });
    await vi.waitFor(() => expect(onFiles).toHaveBeenCalledWith([file]));
    consumer!({ files: [] });
    expect(onFiles).toHaveBeenCalledTimes(1);
    vi.stubGlobal("launchQueue", undefined);
    expect(() => listenForLaunchFiles(onFiles)).not.toThrow();
  });
});

describe("files shared to f1t (share target)", () => {
  const fakeCaches = (entries: { name: string; body: string }[]) => {
    const deleted: string[] = [];
    const cache = {
      keys: async () => entries.map((_, i) => new Request(`http://localhost/__shared/${i}`)),
      match: async (req: Request) => {
        const e = entries[Number(req.url.split("/").pop())]!;
        return new Response(e.body, { headers: { "x-file-name": encodeURIComponent(e.name) } });
      },
    };
    vi.stubGlobal("caches", {
      open: async () => cache,
      delete: async (n: string) => deleted.push(n),
    });
    return deleted;
  };

  it("reads the files the service worker kept, clears them and tidies the URL", async () => {
    const deleted = fakeCaches([{ name: "morning ride.fit", body: "abc" }]);
    history.replaceState(null, "", "/?shared=1");
    const files = await takeSharedFiles();
    expect(files.map((f) => f.name)).toEqual(["morning ride.fit"]);
    expect(await files[0]!.text()).toBe("abc");
    expect(deleted).toEqual(["f1t:shared"]);
    expect(location.search).toBe("");
  });

  it("does nothing on an ordinary page load or when the cache fails", async () => {
    fakeCaches([]);
    expect(await takeSharedFiles()).toEqual([]);
    vi.stubGlobal("caches", { open: async () => Promise.reject(new Error("no")) });
    history.replaceState(null, "", "/?shared=1");
    expect(await takeSharedFiles()).toEqual([]);
  });
});
