import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { decodeFit } from "@/fit/decode";
import { loadFixture } from "@/test/fixtures";
import { useFiles, type OpenFile } from "@/store/files";
import { usePanels } from "./usePanels";

const ready = async (id: string, slot: number): Promise<OpenFile> => {
  const r = await decodeFit(loadFixture("ride.fit"));
  if (!r.ok) throw new Error();
  return {
    id,
    name: `${id}.fit`,
    slot,
    status: "ready",
    hidden: false,
    sessionIndex: 0,
    activity: r.file.activities[0],
    issues: [],
  } as OpenFile;
};

describe("usePanels", () => {
  beforeEach(async () => {
    useFiles.setState({ files: [await ready("a", 0), await ready("b", 1)], primaryId: "b" });
  });

  it("orders the Baseline first, then the other Visible files in list order", () => {
    const { result } = renderHook(() => usePanels());
    expect(result.current.ordered.map((f) => f.id)).toEqual(["b", "a"]);
  });

  // Panels rebuild from `ordered` (the Route map tears MapLibre down when its tracks change),
  // so an unrelated re-render, such as opening the Settings sheet, must hand back the same array.
  it("keeps the same ordered array across unrelated re-renders", () => {
    const { result, rerender } = renderHook(() => usePanels());
    const before = result.current.ordered;
    rerender();
    expect(result.current.ordered).toBe(before);
    act(() => useFiles.setState({ primaryId: "a" }));
    expect(result.current.ordered).not.toBe(before);
    expect(result.current.ordered.map((f) => f.id)).toEqual(["a", "b"]);
  });
});
