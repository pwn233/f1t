import { describe, expect, it } from "vitest";
import { fixtureFile, settle } from "@/test/fixtures";
import { notices } from "@/test/setup";
import { createIdbStorage } from "@/files/storage";
import { messages } from "@/i18n/messages";
import { displayOrder, useFiles } from "./files";

const m = messages.en;
const files = () => useFiles.getState().files;
const add = (...names: string[]) => useFiles.getState().addFiles(names.map((n) => fixtureFile(n)));
const titles = () => notices.mock.calls.map(([n]) => n.title);
/** Reload: memory gone, IndexedDB kept. */
const reload = async () => {
  await settle();
  useFiles.getState().reset();
  await useFiles.getState().init();
};

describe("adding files", () => {
  it("adds a ride as the Primary file in slot A", async () => {
    await add("ride.fit");
    const [f] = files();
    expect(f).toMatchObject({ name: "ride.fit", status: "ready", slot: 0, hidden: false });
    expect(f!.activity?.sport).toBe("cycling");
    expect(useFiles.getState().primaryId).toBe(f!.id);
    expect(notices).not.toHaveBeenCalled();
  });

  it("allows duplicates, each with its own slot", async () => {
    await add("ride.fit", "ride.fit");
    expect(files().map((f) => f.slot)).toEqual([0, 1]);
  });

  it("reports a single rejection on its own", async () => {
    await add("not-fit.fit");
    expect(files()).toEqual([]);
    expect(titles()).toEqual([m.notFit("not-fit.fit")]);
  });

  it("groups several rejections from one drop behind Details", async () => {
    await add("ride.fit", "not-fit.fit", "course.fit", "run.fit");
    expect(files()).toHaveLength(1);
    expect(notices).toHaveBeenCalledWith({
      title: m.notAddedCount(3),
      details: [
        m.notFit("not-fit.fit"),
        m.notActivity("course.fit", "course"),
        m.otherSport("run.fit", "running", "cycling"),
      ],
    });
  });

  it("adds until full and reports the rest", async () => {
    await add("ride.fit", "ride.fit", "indoor.fit", "big-endian.fit", "ride.fit", "ride.fit");
    expect(files()).toHaveLength(4);
    expect(titles()).toEqual([m.overMax(2)]);
  });

  it("opens damaged files with their row ⚠", async () => {
    await add("truncated.fit", "bad-checksum.fit");
    expect(files().map((f) => f.issues.map((i) => i.kind))).toEqual([["truncated"], ["checksum"]]);
  });
});

describe("multisport files", () => {
  it("asks which sessions to open and adds each as its own Open file", async () => {
    const adding = add("multisport.fit");
    await expect.poll(() => useFiles.getState().pick).toBeDefined();
    const pick = useFiles.getState().pick!;
    expect(pick).toMatchObject({ name: "multisport.fit", max: 4, sport: undefined });
    expect(pick.activities.map((a) => a.sport)).toEqual([
      "cycling",
      "transition",
      "running",
      "cycling",
    ]);
    pick.resolve([0, 3]);
    await adding;
    expect(files().map((f) => [f.sessionIndex, f.slot])).toEqual([
      [0, 0],
      [3, 1],
    ]);
    expect(useFiles.getState().pick).toBeUndefined();
  });

  it("adds nothing when the picker is cancelled, and limits picks to the open sport", async () => {
    await add("ride.fit");
    const adding = add("multisport.fit");
    await expect.poll(() => useFiles.getState().pick).toBeDefined();
    expect(useFiles.getState().pick).toMatchObject({ max: 3, sport: "cycling" });
    useFiles.getState().pick!.resolve([]);
    await adding;
    expect(files()).toHaveLength(1);
    expect(notices).not.toHaveBeenCalled();
  });
});

describe("changing open files", () => {
  it("removes with Undo, promoting the next file to primary", async () => {
    await add("ride.fit", "indoor.fit");
    const [a, b] = files();
    useFiles.getState().remove(a!.id);
    expect(useFiles.getState().primaryId).toBe(b!.id);
    const notice = notices.mock.calls.at(-1)![0];
    expect(notice.title).toBe(m.removed("ride.fit"));
    notice.action.run();
    expect(files().map((f) => f.id)).toEqual([a!.id, b!.id]);
    expect(useFiles.getState().primaryId).toBe(a!.id);
    notice.action.run(); // a second Undo does nothing
    expect(files()).toHaveLength(2);
  });

  it("gives a freed slot to the next file added", async () => {
    await add("ride.fit", "ride.fit", "ride.fit");
    useFiles.getState().remove(files()[1]!.id);
    await add("indoor.fit");
    expect(files().map((f) => f.slot)).toEqual([0, 2, 1]);
  });

  it("hides, shows and makes primary; the primary file is listed first", async () => {
    await add("ride.fit", "indoor.fit");
    const [a, b] = files();
    const s = useFiles.getState();
    s.toggleHidden(a!.id);
    expect(files()[0]!.hidden).toBe(true);
    s.makePrimary(b!.id);
    expect(displayOrder(files(), b!.id).map((f) => f.id)).toEqual([b!.id, a!.id]);
    expect(displayOrder(files(), undefined).map((f) => f.id)).toEqual([a!.id, b!.id]);
  });

  it("replaces a file in place, keeping its slot", async () => {
    await add("ride.fit", "ride.fit");
    const id = files()[1]!.id;
    await useFiles.getState().replace(id, fixtureFile("indoor.fit"));
    expect(files()[1]).toMatchObject({ id, slot: 1, name: "indoor.fit" });
    expect(files()[1]!.activity?.subSport).toBe("indoor_cycling");
  });

  it("keeps the old file when a replacement is rejected", async () => {
    await add("ride.fit", "ride.fit");
    const before = files()[1]!;
    await useFiles.getState().replace(before.id, fixtureFile("run.fit"));
    expect(files()[1]).toBe(before);
    expect(titles()).toEqual([m.otherSport("run.fit", "running", "cycling")]);
  });

  it("lets the only file be replaced by another sport", async () => {
    await add("ride.fit");
    await useFiles.getState().replace(files()[0]!.id, fixtureFile("run.fit"));
    expect(files()[0]!.activity?.sport).toBe("running");
  });
});

describe("persistence (SPEC §3)", () => {
  it("restores open files with primary and hidden state after a reload", async () => {
    await add("ride.fit", "indoor.fit");
    const [a, b] = files();
    useFiles.getState().makePrimary(b!.id);
    useFiles.getState().toggleHidden(a!.id);
    await reload();
    expect(files().map((f) => [f.id, f.status, f.hidden])).toEqual([
      [a!.id, "ready", true],
      [b!.id, "ready", false],
    ]);
    expect(useFiles.getState().primaryId).toBe(b!.id);
  });

  it("keeps the last set as Last opened when every file is removed, and reopens it", async () => {
    await add("ride.fit");
    useFiles.getState().remove(files()[0]!.id);
    expect(useFiles.getState().recent?.entries.map((e) => e.name)).toEqual(["ride.fit"]);
    await reload();
    expect(files()).toEqual([]);
    expect(useFiles.getState().recent?.open).toBe(false);
    await useFiles.getState().reopen();
    expect(files().map((f) => f.status)).toEqual(["ready"]);
  });

  it("goes back to Landing with one toast and deletes the data when restore fails", async () => {
    const storage = createIdbStorage();
    await storage.saveState({
      open: true,
      entries: [{ id: "gone", name: "x.fit", sessionIndex: 0, slot: 0, hidden: false }],
    });
    await useFiles.getState().init();
    expect(files()).toEqual([]);
    expect(titles()).toEqual([m.restoreFailed]);
    await settle();
    expect(await storage.loadState()).toBeUndefined();
  });

  it("restores only once per page load", async () => {
    await add("ride.fit");
    await settle();
    useFiles.getState().reset();
    await Promise.all([useFiles.getState().init(), useFiles.getState().init()]);
    expect(files()).toHaveLength(1);
  });
});

describe("storage", () => {
  it("fails soft without IndexedDB", async () => {
    const s = createIdbStorage(() => undefined);
    expect(await s.loadState()).toBeUndefined();
    await expect(s.saveBytes("a", new ArrayBuffer(1))).resolves.toBeUndefined();
    expect(await s.loadBytes("a")).toBeUndefined();
  });

  it("prunes bytes no entry needs", async () => {
    const s = createIdbStorage();
    await s.saveBytes("keep", new ArrayBuffer(1));
    await s.saveBytes("drop", new ArrayBuffer(1));
    await s.prune(new Set(["keep"]));
    expect(await s.loadBytes("keep")).toBeDefined();
    expect(await s.loadBytes("drop")).toBeUndefined();
  });
});

describe("the sample ride", () => {
  it("keeps its sample label across a reload", async () => {
    await useFiles
      .getState()
      .addFiles([fixtureFile("ride.fit", "sample-ride.fit")], { sample: true });
    expect(files()[0]!.sample).toBe(true);
    await reload();
    expect(files()[0]).toMatchObject({ sample: true, status: "ready" });
  });
});
