import { beforeEach, describe, expect, it, vi } from "vitest";
import { toastManager } from "@/lib/toast";
import { messages } from "@/i18n/messages";
import { LAYOUT_KEY, useLayout } from "./layout";
import { resetLayout } from "./resetLayout";

const item = { i: "speed", id: "speed", x: 0, y: 0, w: 2, h: 2 } as const;
beforeEach(() => useLayout.setState({ layouts: {}, hidden: [], extras: [], editing: false }));

describe("layout store (SPEC §6)", () => {
  it("saves one Layout per breakpoint and persists it under an f1t: key", () => {
    useLayout.getState().save("lg", [{ ...item, moved: true } as typeof item]);
    expect(useLayout.getState().layouts).toEqual({ lg: [item] });
    const stored = JSON.parse(localStorage.getItem(LAYOUT_KEY)!);
    expect(stored.state).toEqual({ layouts: { lg: [item] }, hidden: [], extras: [] });
  });

  it("hides and shows core panels; adds and removes extra field charts", () => {
    const s = useLayout.getState();
    s.hide("power");
    s.hide("power");
    s.show("extra:Core Temp");
    s.show("extra:Core Temp");
    expect(useLayout.getState()).toMatchObject({ hidden: ["power"], extras: ["extra:Core Temp"] });
    s.show("power");
    s.hide("extra:Core Temp");
    expect(useLayout.getState()).toMatchObject({ hidden: [], extras: [] });
  });

  it("resets every width at once with an Undo toast", () => {
    const s = useLayout.getState();
    s.save("xl", [item]);
    s.hide("grade");
    const add = vi.spyOn(toastManager, "add");
    resetLayout();
    expect(useLayout.getState()).toMatchObject({ layouts: {}, hidden: [] });
    const toast = add.mock.lastCall![0];
    expect(toast.title).toBe(messages.en.layoutReset);
    expect(toast.actionProps?.children).toBe(messages.en.undo);
    toast.actionProps!.onClick!({} as never);
    toastManager.close();
    expect(useLayout.getState()).toMatchObject({ layouts: { xl: [item] }, hidden: ["grade"] });
  });
});
