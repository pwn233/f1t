import { describe, expect, it } from "vitest";
import { markEdges } from "./useScrollHint";

const box = (m: Partial<Record<string, number>>) => {
  const el = document.createElement("div");
  const dims = {
    scrollTop: 0,
    scrollHeight: 100,
    clientHeight: 100,
    scrollLeft: 0,
    scrollWidth: 100,
    clientWidth: 100,
    ...m,
  };
  for (const [k, v] of Object.entries(dims)) Object.defineProperty(el, k, { value: v });
  return el;
};
const more = (el: HTMLElement) =>
  ["top", "bottom", "left", "right"].filter((e) => el.hasAttribute(`data-more-${e}`));

describe("markEdges", () => {
  it("marks nothing when everything fits", () => {
    const el = box({});
    markEdges(el);
    expect(more(el)).toEqual([]);
  });

  it("marks the edges that still have content beyond them", () => {
    const atTop = box({ scrollHeight: 300 });
    markEdges(atTop);
    expect(more(atTop)).toEqual(["bottom"]);
    const middle = box({ scrollHeight: 300, scrollTop: 100 });
    markEdges(middle);
    expect(more(middle)).toEqual(["top", "bottom"]);
    const atEnd = box({ scrollHeight: 300, scrollTop: 200, scrollWidth: 250, scrollLeft: 50 });
    markEdges(atEnd);
    expect(more(atEnd)).toEqual(["top", "left", "right"]);
  });

  it("clears marks once an edge is reached", () => {
    const el = box({ scrollHeight: 300 });
    el.setAttribute("data-more-top", "");
    markEdges(el);
    expect(more(el)).toEqual(["bottom"]);
  });
});
