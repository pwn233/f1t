import { StrictMode } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";
import { useDelayed } from "@/hooks/useDelayed";
import { messages } from "@/i18n/messages";
import { notify, toastManager } from "@/lib/toast";
import { configureFiles, useFiles } from "@/store/files";
import { DEFAULT_SETTINGS, useSettings } from "@/store/settings";
import { fixtureFile, settle } from "@/test/fixtures";
import { setMedia } from "@/test/setup";
import { renderHook } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const m = messages.en;
/** The collapsed File card's button: its name is its visible text, ending in "+N files". */
const MORE = /\+\d files/;

beforeEach(() => {
  useSettings.setState(DEFAULT_SETTINGS);
  configureFiles({ notify }); // real toasts for these tests
});
afterEach(() => act(() => toastManager.close()));

const renderApp = () =>
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

const pick = (testId: string, ...names: string[]) =>
  act(async () => {
    fireEvent.change(screen.getByTestId(testId), {
      target: { files: names.map((n) => fixtureFile(n)) },
    });
    await settle();
  });
const card = () => screen.getByRole("region", { name: m.openFiles });

describe("one open file", () => {
  it("shows the friendly label, filename and inline Change, Remove, Add", async () => {
    renderApp();
    await pick("file-input", "ride.fit");
    const c = await waitFor(card);
    expect(within(c).getByText("26 Dec · Ride · 8.5 km")).toBeTruthy();
    expect(within(c).getByText("ride.fit")).toBeTruthy();
    for (const name of [m.change, m.remove, m.add])
      expect(within(c).getByRole("button", { name })).toBeTruthy();
  });

  it("follows the units setting", async () => {
    useSettings.setState({ units: "imperial" });
    renderApp();
    await pick("file-input", "ride.fit");
    expect(await screen.findByText("26 Dec · Ride · 5.3 mi")).toBeTruthy();
  });

  it("removes to Landing with an Undo toast", async () => {
    renderApp();
    await pick("file-input", "ride.fit");
    fireEvent.click(within(await waitFor(card)).getByRole("button", { name: m.remove }));
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
    expect(await screen.findByText(m.removed("ride.fit"))).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: m.undo }));
    expect(await screen.findByText("ride.fit")).toBeTruthy();
  });

  it("replaces through Change", async () => {
    renderApp();
    await pick("file-input", "ride.fit");
    fireEvent.click(within(await waitFor(card)).getByRole("button", { name: m.change }));
    await pick("replace-input", "indoor.fit");
    expect(await screen.findByText("indoor.fit")).toBeTruthy();
  });

  it("shows a row ⚠ for an incomplete file", async () => {
    renderApp();
    await pick("file-input", "truncated.fit");
    expect(await screen.findByText(m.incomplete("14:01"))).toBeTruthy();
  });
});

describe("several open files", () => {
  it("collapses to the primary file and a +N badge, and expands into rows", async () => {
    renderApp();
    await pick("file-input", "ride.fit", "indoor.fit");
    const toggle = await screen.findByRole("button", { name: MORE });
    expect(within(toggle).getByText(m.moreFiles(1))).toBeTruthy();
    fireEvent.click(toggle);
    expect(screen.getByText(m.filesOpen(2))).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(3); // two files + "Add file to compare"
    expect(screen.getByText(m.primary)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /files open/ }));
    expect(screen.getByRole("button", { name: MORE })).toBeTruthy();
  });

  it("row menu on desktop: Make primary reorders the list", async () => {
    renderApp();
    await pick("file-input", "ride.fit", "indoor.fit");
    fireEvent.click(await screen.findByRole("button", { name: MORE }));
    fireEvent.click(screen.getByRole("button", { name: m.fileActions("indoor.fit") }));
    fireEvent.click(await screen.findByRole("menuitem", { name: m.makePrimary }));
    await waitFor(() => {
      const first = screen.getAllByRole("listitem")[0]!;
      expect(within(first).getByText("indoor.fit")).toBeTruthy();
      expect(within(first).getByText(m.primary)).toBeTruthy();
    });
  });

  it("row menu on touch is a bottom drawer: Hide marks the row hidden", async () => {
    setMedia("(pointer: coarse)", true);
    renderApp();
    await pick("file-input", "ride.fit", "indoor.fit");
    fireEvent.click(await screen.findByRole("button", { name: MORE }));
    fireEvent.click(screen.getByRole("button", { name: m.fileActions("ride.fit") }));
    const drawer = await screen.findByRole("dialog");
    expect(drawer.getAttribute("data-side")).toBe("bottom");
    fireEvent.click(within(drawer).getByRole("button", { name: m.hide }));
    expect(await screen.findByText(m.hidden)).toBeTruthy();
  });

  it("adds from the expanded list and by dropping on the Viewer", async () => {
    renderApp();
    await pick("file-input", "ride.fit", "indoor.fit");
    fireEvent.click(await screen.findByRole("button", { name: MORE }));
    expect(screen.getByRole("button", { name: m.addToCompare })).toBeTruthy();
    await pick("add-input", "big-endian.fit");
    const main = screen.getByRole("main");
    fireEvent.dragOver(main);
    expect(main.dataset.dragging).toBe("true");
    await act(async () => {
      fireEvent.drop(main, { dataTransfer: { files: [fixtureFile("ride.fit")] } });
      await settle();
    });
    expect(useFiles.getState().files).toHaveLength(4);
    expect(screen.queryByRole("button", { name: m.addToCompare })).toBeNull(); // full
  });
});

describe("toasts", () => {
  it("groups rejections behind Details", async () => {
    renderApp();
    await pick("file-input", "not-fit.fit", "course.fit");
    expect(await screen.findByText(m.notAddedCount(2))).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: m.details }));
    expect(screen.getByText(m.notFit("not-fit.fit"))).toBeTruthy();
    expect(screen.getByText(m.notActivity("course.fit", "course"))).toBeTruthy();
  });
});

describe("multisport session picker", () => {
  it("adds the picked sessions of one sport (popover on desktop)", async () => {
    renderApp();
    await pick("file-input", "multisport.fit");
    const dialog = await screen.findByRole("dialog");
    const boxes = within(dialog).getAllByRole("checkbox") as HTMLInputElement[];
    expect(boxes.map((b) => b.disabled)).toEqual([false, true, false, false]); // transition can't be picked
    fireEvent.click(boxes[0]!);
    expect(boxes[2]!.disabled).toBe(true); // running, once cycling is picked
    fireEvent.click(boxes[3]!);
    fireEvent.click(within(dialog).getByRole("button", { name: m.addSessions(2) }));
    await waitFor(() =>
      expect(useFiles.getState().files.map((f) => f.sessionIndex)).toEqual([0, 3]),
    );
    fireEvent.click(await screen.findByRole("button", { name: MORE }));
    expect(screen.getByText("multisport.fit · Ride (4/4)")).toBeTruthy();
  });

  it("is a bottom drawer on touch, and Cancel adds nothing", async () => {
    setMedia("(max-width: 999px)", true);
    renderApp();
    await pick("file-input", "multisport.fit");
    const drawer = await screen.findByRole("dialog");
    expect(drawer.getAttribute("data-side")).toBe("bottom");
    fireEvent.click(within(drawer).getByRole("button", { name: m.cancel }));
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toBeTruthy());
  });
});

describe("Landing: Last opened", () => {
  it("offers Reopen for the last set", async () => {
    renderApp();
    await pick("file-input", "ride.fit", "indoor.fit");
    await act(async () => {
      for (const f of useFiles.getState().files) useFiles.getState().remove(f.id);
      await settle();
    });
    expect(screen.getByText(m.lastOpened)).toBeTruthy();
    // Removed one by one, so the last set held only the second file.
    expect(screen.getByText("indoor.fit")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: m.reopen }));
    expect(await screen.findByRole("region", { name: m.openFiles })).toBeTruthy();
  });
});

describe("useDelayed", () => {
  it("turns on only after the delay", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ on }) => useDelayed(on, 300), {
      initialProps: { on: true },
    });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(300));
    expect(result.current).toBe(true);
    rerender({ on: false });
    expect(result.current).toBe(false);
    vi.useRealTimers();
  });
});

describe("Try a sample ride", () => {
  it("opens the bundled sample, labelled as such with the route credit", async () => {
    const bytes = readFileSync(join(process.cwd(), "public", "sample-ride.fit"));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(bytes)),
    );
    renderApp();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: m.trySample }));
      await settle();
    });
    const c = await waitFor(card);
    expect(within(c).getByText(`${m.sampleLabel} · ${m.sampleRoute} · 23.5 km`)).toBeTruthy();
    expect(within(c).getByText(`sample-ride.fit · ${m.sampleCredit}`)).toBeTruthy();
    expect(useFiles.getState().files[0]!.sample).toBe(true);
    vi.unstubAllGlobals();
  });

  it("says so when the sample can't be loaded", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 404 })),
    );
    renderApp();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: m.trySample }));
      await settle();
    });
    expect(await screen.findByText(m.sampleFailed)).toBeTruthy();
    vi.unstubAllGlobals();
  });
});
