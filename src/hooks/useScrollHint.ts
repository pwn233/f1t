// Marks which edges of a scroll container still have content beyond them, as data-more-top /
// -bottom / -left / -right, so CSS can fade that edge instead of showing a scrollbar (SPEC §8; chosen
// in the scroll-hint prototype, wayfinder ticket #30).
import { useCallback, useEffect } from "react";

const EDGE = 1;

export function markEdges(el: HTMLElement) {
  const { scrollTop, scrollHeight, clientHeight, scrollLeft, scrollWidth, clientWidth } = el;
  el.toggleAttribute("data-more-top", scrollTop > EDGE);
  el.toggleAttribute("data-more-bottom", scrollTop + clientHeight < scrollHeight - EDGE);
  el.toggleAttribute("data-more-left", scrollLeft > EDGE);
  el.toggleAttribute("data-more-right", scrollLeft + clientWidth < scrollWidth - EDGE);
}

/** Ref callback: keeps the data-more-* attributes in step with scrolling, resizing and content. */
export function useScrollHint<T extends HTMLElement>() {
  return useCallback((el: T | null) => {
    if (!el) return;
    const update = () => markEdges(el);
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    const mo = new MutationObserver(update);
    mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] });
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
      mo.disconnect();
    };
  }, []);
}

/** The page itself: marks <html> so CSS can fade the viewport edges that have more. */
export function usePageScrollHint() {
  useEffect(() => {
    const update = () => markEdges(document.documentElement);
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    const ro = new ResizeObserver(update);
    ro.observe(document.body);
    return () => {
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
      ro.disconnect();
    };
  }, []);
}
