// Always-on panel moving (SPEC §6): drag a Panel onto another to Swap them. Desktop drags from
// the ⠿ handle; phones and tablets Lift a Panel with a long-press anywhere on it.
import { useCallback, useEffect, useRef, useState } from "react";
import type { PanelKey } from "@/panels/layout";

/** Hold still this long to Lift a Panel on touch. */
export const LIFT_MS = 400;
/** Moving further than this before the Lift cancels it (the page scrolls or a chart scrubs). */
const LIFT_SLOP_PX = 8;
/** A mouse drag starts after this much movement, so a click on the handle does nothing. */
const DRAG_THRESHOLD_PX = 4;
/** Auto-scroll when the pointer is this close to the top or bottom of the window. */
const EDGE_PX = 64;
const EDGE_SPEED = 14;

export interface SwapDrag {
  id: PanelKey;
  /** Offset of the dragged Panel from where it started, scroll included. */
  dx: number;
  dy: number;
  /** The Panel under the pointer: dropping swaps with it. */
  target?: PanelKey;
}

const panelAt = (x: number, y: number, except: PanelKey): PanelKey | undefined => {
  const id = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-panel]")
    ?.getAttribute("data-panel");
  return id && id !== except ? (id as PanelKey) : undefined;
};

/**
 * Returns the current drag (to render) and a ref callback for the grid element. `onSwap` runs
 * when a Panel is dropped on another; dropping anywhere else, or Esc, cancels.
 */
export function useSwapDrag(onSwap: (a: PanelKey, b: PanelKey) => void, touch: boolean) {
  const [drag, setDrag] = useState<SwapDrag | null>(null);
  const latest = useRef(onSwap);
  useEffect(() => {
    latest.current = onSwap;
  });

  const bind = useCallback(
    (grid: HTMLElement | null) => {
      if (!grid) return;
      let start: { id: PanelKey; x: number; y: number; scroll: number } | null = null;
      let active = false;
      let current: SwapDrag | null = null;
      let point = { x: 0, y: 0 };
      let timer = 0;
      let frame = 0;

      const update = () => {
        if (!start || !active) return;
        current = {
          id: start.id,
          dx: point.x - start.x,
          dy: point.y - start.y + (scrollY - start.scroll),
          target: panelAt(point.x, point.y, start.id),
        };
        setDrag(current);
      };
      // Near the top or bottom of the window, keep scrolling while the drag is held there.
      const scrollLoop = () => {
        if (!active) return;
        const dir = point.y < EDGE_PX ? -1 : point.y > innerHeight - EDGE_PX ? 1 : 0;
        if (dir) {
          scrollBy(0, dir * EDGE_SPEED);
          update();
        }
        frame = requestAnimationFrame(scrollLoop);
      };
      const begin = () => {
        active = true;
        update();
        frame = requestAnimationFrame(scrollLoop);
      };
      const finish = (drop: boolean) => {
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        if (drop && active && current?.target) latest.current(current.id, current.target);
        const was = active;
        start = null;
        active = false;
        current = null;
        setDrag(null);
        return was;
      };

      // Desktop: press the ⠿ handle and move.
      const onPointerDown = (e: PointerEvent) => {
        if (e.pointerType === "touch" || e.button !== 0) return;
        const handle = (e.target as Element).closest(".drag-handle");
        const id = handle?.closest("[data-panel]")?.getAttribute("data-panel");
        if (!id) return;
        e.preventDefault();
        start = { id: id as PanelKey, x: e.clientX, y: e.clientY, scroll: scrollY };
        point = { x: e.clientX, y: e.clientY };
        addEventListener("pointermove", onPointerMove);
        addEventListener("pointerup", onPointerUp, { once: true });
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!start) return;
        point = { x: e.clientX, y: e.clientY };
        if (!active && Math.hypot(point.x - start.x, point.y - start.y) > DRAG_THRESHOLD_PX)
          begin();
        else update();
      };
      const onPointerUp = () => {
        removeEventListener("pointermove", onPointerMove);
        finish(true);
      };

      // Touch: hold still on a Panel to Lift it, then drag.
      const onTouchStart = (e: TouchEvent) => {
        if (e.touches.length !== 1) return finish(false);
        const id = (e.target as Element).closest("[data-panel]")?.getAttribute("data-panel");
        // The ⋯ menu and the resize grip keep their own touch handling.
        if (!id || (e.target as Element).closest("button, .react-resizable-handle")) return;
        const t = e.touches[0]!;
        start = { id: id as PanelKey, x: t.clientX, y: t.clientY, scroll: scrollY };
        point = { x: t.clientX, y: t.clientY };
        timer = window.setTimeout(() => {
          navigator.vibrate?.(12);
          begin();
        }, LIFT_MS);
      };
      const onTouchMove = (e: TouchEvent) => {
        if (!start) return;
        const t = e.touches[0]!;
        point = { x: t.clientX, y: t.clientY };
        if (!active) {
          if (Math.hypot(point.x - start.x, point.y - start.y) > LIFT_SLOP_PX) finish(false);
          return;
        }
        // Lifted: the finger moves the Panel, not the page or a chart's cursor.
        e.preventDefault();
        e.stopPropagation();
        update();
      };
      const onTouchEnd = (e: TouchEvent) => {
        // A Lift ends without the tap that would otherwise follow.
        if (finish(e.type === "touchend")) e.preventDefault();
      };
      // While lifted, keep charts from scrubbing to the finger.
      const onTouchPointerMove = (e: PointerEvent) => {
        if (active && e.pointerType === "touch") e.stopPropagation();
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape" && start) finish(false);
      };
      // A long-press would otherwise open the browser's context menu.
      const onContextMenu = (e: Event) => {
        if (start) e.preventDefault();
      };

      grid.addEventListener("pointerdown", onPointerDown);
      addEventListener("keydown", onKey);
      grid.addEventListener("contextmenu", onContextMenu);
      if (touch) {
        grid.addEventListener("touchstart", onTouchStart, { passive: true });
        addEventListener("touchmove", onTouchMove, { passive: false, capture: true });
        addEventListener("touchend", onTouchEnd, { capture: true });
        addEventListener("touchcancel", onTouchEnd, { capture: true });
        addEventListener("pointermove", onTouchPointerMove, { capture: true });
      }
      return () => {
        finish(false);
        grid.removeEventListener("pointerdown", onPointerDown);
        removeEventListener("pointermove", onPointerMove);
        removeEventListener("pointerup", onPointerUp);
        removeEventListener("keydown", onKey);
        grid.removeEventListener("contextmenu", onContextMenu);
        grid.removeEventListener("touchstart", onTouchStart);
        removeEventListener("touchmove", onTouchMove, { capture: true });
        removeEventListener("touchend", onTouchEnd, { capture: true });
        removeEventListener("touchcancel", onTouchEnd, { capture: true });
        removeEventListener("pointermove", onTouchPointerMove, { capture: true });
      };
    },
    [touch],
  );

  return { drag, bind };
}
