import { StrictMode } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { messages, sportName } from "./i18n/messages";
import { DEFAULT_SETTINGS, useSettings } from "./store/settings";
import { setMedia } from "./test/setup";

beforeEach(() => useSettings.setState(DEFAULT_SETTINGS));

const renderApp = (onFiles?: (files: File[]) => void) =>
  render(
    <StrictMode>
      <App onFiles={onFiles} />
    </StrictMode>,
  );

const fitFile = () => new File([new Uint8Array([14, 16])], "ride.fit");

describe("Landing", () => {
  it("shows the drop screen with the privacy line", () => {
    renderApp();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("DROP\n.FIT");
    expect(screen.getByText(messages.en.privacy)).toBeTruthy();
    // The bundled sample ride is available from the first visit.
    expect(
      screen.getByRole("button", { name: messages.en.trySample }).hasAttribute("disabled"),
    ).toBe(false);
  });

  it("passes picked files on and opens the picker from the button", () => {
    const onFiles = vi.fn();
    renderApp(onFiles);
    const input = screen.getByTestId("file-input") as HTMLInputElement;
    const click = vi.spyOn(input, "click");
    fireEvent.click(screen.getByRole("button", { name: messages.en.chooseFiles }));
    expect(click).toHaveBeenCalled();
    fireEvent.change(input, { target: { files: [fitFile()] } });
    expect(onFiles).toHaveBeenCalledWith([expect.objectContaining({ name: "ride.fit" })]);
  });

  it("highlights while dragging and passes dropped files on", () => {
    const onFiles = vi.fn();
    renderApp(onFiles);
    const main = screen.getByRole("main");
    const zone = screen.getByRole("region", { name: messages.en.chooseFiles });
    fireEvent.dragOver(main);
    expect(zone.dataset.dragging).toBe("true");
    fireEvent.dragLeave(main);
    expect(zone.dataset.dragging).toBeUndefined();
    fireEvent.dragOver(main);
    fireEvent.drop(main, { dataTransfer: { files: [fitFile()] } });
    expect(onFiles).toHaveBeenCalledWith([expect.objectContaining({ name: "ride.fit" })]);
    expect(zone.dataset.dragging).toBeUndefined();
  });

  it("works without an onFiles handler", () => {
    renderApp();
    fireEvent.change(screen.getByTestId("file-input"), { target: { files: [fitFile()] } });
    expect(screen.getByRole("main")).toBeTruthy();
  });
});

describe("Settings sheet", () => {
  const openSettings = async () => {
    fireEvent.click(screen.getByRole("button", { name: messages.en.settings }));
    return screen.findByRole("dialog");
  };

  it("switches theme, which toggles the dark class", async () => {
    renderApp();
    const dialog = await openSettings();
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    fireEvent.click(within(dialog).getByRole("button", { name: messages.en.themeDark }));
    expect(useSettings.getState().theme).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    // re-pressing the selected option keeps it selected
    fireEvent.click(within(dialog).getByRole("button", { name: messages.en.themeDark }));
    expect(useSettings.getState().theme).toBe("dark");
  });

  it("follows the OS theme in Auto", () => {
    setMedia("(prefers-color-scheme: dark)", true);
    renderApp();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    act(() => setMedia("(prefers-color-scheme: dark)", false));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("changes units, temperature and smoothing", async () => {
    renderApp();
    const dialog = await openSettings();
    fireEvent.click(within(dialog).getByRole("button", { name: messages.en.imperial }));
    fireEvent.click(within(dialog).getByRole("button", { name: "°F" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "30 s" }));
    const s = useSettings.getState();
    expect([s.units, s.tempUnit, s.smoothing]).toEqual(["imperial", "f", 30]);
  });

  it("switches the UI to Thai and sets <html lang>", async () => {
    renderApp();
    const dialog = await openSettings();
    fireEvent.click(within(dialog).getByRole("button", { name: "ไทย" }));
    expect(document.documentElement.lang).toBe("th");
    expect(screen.getByText(messages.th.chooseFiles)).toBeTruthy();
  });

  it("shows version, build and a GitHub link that opens in a new tab", async () => {
    renderApp();
    const dialog = await openSettings();
    const link = within(dialog).getByRole("link", { name: /GitHub/ });
    expect(link.getAttribute("href")).toBe("https://github.com/pwn233/f1t");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(within(dialog).getByText(/dev · local|\d+\.\d+\.\d+ · \w+/)).toBeTruthy();
  });

  it("opens as a side sheet on desktop and a bottom drawer on touch", async () => {
    const { unmount } = renderApp();
    expect((await openSettings()).getAttribute("data-side")).toBe("right");
    unmount();
    setMedia("(max-width: 999px)", true);
    renderApp();
    expect((await openSettings()).getAttribute("data-side")).toBe("bottom");
  });
});

describe("Thai messages", () => {
  it("translate every key", () => {
    expect(Object.keys(messages.th).sort()).toEqual(Object.keys(messages.en).sort());
  });

  it("fill in every argument of every message function, in both languages", () => {
    for (const dict of [messages.en, messages.th]) {
      for (const [key, value] of Object.entries(dict)) {
        if (typeof value !== "function") continue;
        const args = Array.from({ length: value.length }, (_, i) => `«${i}»`);
        const text = (value as (...a: string[]) => string)(...args);
        // noMetric's second argument is a boolean (one file or several), not text.
        const textArgs = key === "noMetric" ? args.slice(0, 1) : args;
        for (const a of textArgs) expect(text, `${key}`).toContain(a);
      }
    }
    expect(messages.en.addSessions(1)).toBe("Add 1 session");
    expect(messages.en.overMax(1)).toContain("1 file,");
  });

  it("name sports for labels and sentences", () => {
    expect(sportName("cycling", "th")).toEqual({ label: "ปั่น", noun: "ปั่นจักรยาน" });
    expect(sportName("stand_up_paddleboarding", "en")).toEqual({
      label: "Stand up paddleboarding",
      noun: "stand up paddleboarding",
    });
  });
});
