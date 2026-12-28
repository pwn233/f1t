import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PanelKey } from "@/panels/layout";
import { LIFT_MS, useSwapDrag } from "./useSwapDrag";

function Grid({ onSwap, touch }: { onSwap: (a: PanelKey, b: PanelKey) => void; touch: boolean }) {
  const { drag, bind } = useSwapDrag(onSwap, touch);
  return (
    <div ref={bind}>
      <div data-panel="speed" data-testid="speed">
        <span className="drag-handle" data-testid="handle" />
        <p>Speed</p>
      </div>
      <div data-panel="power" data-testid="power" />
      <output data-testid="state">{drag ? `${drag.id}>${drag.target ?? ""}` : "idle"}</output>
    </div>
  );
}

const state = () => screen.getByTestId("state").textContent;
const pointer = (type: string, target: Element | Window, x: number, y: number) =>
  fireEvent(
    target,
    new PointerEvent(type, {
      bubbles: true,
      button: 0,
      pointerType: "mouse",
      clientX: x,
      clientY: y,
    }),
  );
const touch = (type: string, target: Element, x: number, y: number) => {
  const t = { clientX: x, clientY: y, identifier: 1, target } as unknown as Touch;
  const touches = type === "touchend" ? [] : [t];
  fireEvent(
    target,
    new TouchEvent(type, { bubbles: true, cancelable: true, touches, changedTouches: [t] }),
  );
};

beforeEach(() => {
  // Over x ≥ 100 the pointer is on the Power panel.
  document.elementFromPoint = ((x: number) =>
    screen.getByTestId(x >= 100 ? "power" : "speed")) as typeof document.elementFromPoint;
});
afterEach(() => vi.useRealTimers());

describe("useSwapDrag", () => {
  it("desktop: dragging the handle onto another Panel swaps them", () => {
    const onSwap = vi.fn();
    render(<Grid onSwap={onSwap} touch={false} />);
    pointer("pointerdown", screen.getByTestId("handle"), 10, 10);
    pointer("pointermove", window, 12, 11); // under the threshold: still a click
    expect(state()).toBe("idle");
    pointer("pointermove", window, 150, 10);
    expect(state()).toBe("speed>power");
    pointer("pointerup", window, 150, 10);
    expect(onSwap).toHaveBeenCalledWith("speed", "power");
    expect(state()).toBe("idle");
  });

  it("desktop: dropping on no other Panel, a click, or Esc changes nothing", () => {
    const onSwap = vi.fn();
    render(<Grid onSwap={onSwap} touch={false} />);
    pointer("pointerdown", screen.getByTestId("handle"), 10, 10);
    pointer("pointerup", window, 10, 10);
    pointer("pointerdown", screen.getByTestId("handle"), 10, 10);
    pointer("pointermove", window, 50, 10);
    pointer("pointerup", window, 50, 10); // still over itself
    pointer("pointerdown", screen.getByTestId("handle"), 10, 10);
    pointer("pointermove", window, 150, 10);
    act(() => void fireEvent.keyDown(window, { key: "Escape" }));
    expect(state()).toBe("idle");
    expect(onSwap).not.toHaveBeenCalled();
  });

  it("touch: a long-press anywhere Lifts the Panel, and releasing over another swaps", () => {
    vi.useFakeTimers();
    const onSwap = vi.fn();
    navigator.vibrate = vi.fn(() => true);
    render(<Grid onSwap={onSwap} touch />);
    touch("touchstart", screen.getByText("Speed"), 10, 10);
    act(() => void vi.advanceTimersByTime(LIFT_MS));
    expect(state()).toBe("speed>");
    expect(navigator.vibrate).toHaveBeenCalled();
    touch("touchmove", screen.getByText("Speed"), 150, 10);
    expect(state()).toBe("speed>power");
    touch("touchend", screen.getByText("Speed"), 150, 10);
    expect(onSwap).toHaveBeenCalledWith("speed", "power");
  });

  it("touch: moving before the long-press ends scrolls instead of lifting", () => {
    vi.useFakeTimers();
    const onSwap = vi.fn();
    render(<Grid onSwap={onSwap} touch />);
    touch("touchstart", screen.getByText("Speed"), 10, 10);
    touch("touchmove", screen.getByText("Speed"), 10, 40);
    act(() => void vi.advanceTimersByTime(LIFT_MS));
    expect(state()).toBe("idle");
    touch("touchend", screen.getByText("Speed"), 10, 40);
    expect(onSwap).not.toHaveBeenCalled();
  });
});
