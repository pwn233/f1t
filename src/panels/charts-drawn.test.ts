import { describe, expect, it, vi } from "vitest";
import { afterCharts, markChartDrawn, resetChartsDrawn } from "./charts-drawn";

describe("afterCharts", () => {
  it("resolves when a chart draws, or after the timeout", async () => {
    resetChartsDrawn();
    const done = vi.fn();
    void afterCharts(10_000).then(done);
    await Promise.resolve();
    expect(done).not.toHaveBeenCalled();
    markChartDrawn();
    await vi.waitFor(() => expect(done).toHaveBeenCalled());

    resetChartsDrawn();
    vi.useFakeTimers();
    const late = vi.fn();
    void afterCharts(50).then(late);
    await vi.advanceTimersByTimeAsync(60);
    expect(late).toHaveBeenCalled();
    vi.useRealTimers();
  });
});
