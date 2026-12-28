// Marks which edges of a scroll container still have content beyond them, as data-more-top /
// -bottom / -left / -right, so CSS can hint the direction (wayfinder ticket #30).
import { useCallback } from "react";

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
