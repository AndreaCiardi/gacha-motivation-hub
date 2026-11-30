import { describe, expect, it, vi } from "vitest";

import {
  buildInkBlotSvg,
  computeInkTransitionMetrics,
  MIN_CORE_RADIUS_RATIO,
  runInkThemeTransition,
} from "@/lib/inkTransition";

describe("ink blot theme transition", () => {
  it("computes an end mask size whose solid core covers all four corners from bottom-right", () => {
    const viewport = { width: 1280, height: 900 };
    const origin = { x: 1220, y: 860 };
    const metrics = computeInkTransitionMetrics(origin, viewport);

    const solidCoreRadius = metrics.endSize * MIN_CORE_RADIUS_RATIO;
    const corners = [
      { x: 0, y: 0 },
      { x: viewport.width, y: 0 },
      { x: 0, y: viewport.height },
      { x: viewport.width, y: viewport.height },
    ];

    for (const corner of corners) {
      const dist = Math.hypot(corner.x - metrics.originX, corner.y - metrics.originY);
      expect(solidCoreRadius).toBeGreaterThan(dist);
    }
  });

  it("builds a valid organic ink blot SVG with main blot path and satellite droplets", () => {
    const svg = buildInkBlotSvg("black");
    expect(svg).toContain("<svg ");
    expect(svg).toContain("<path d=\"M ");
    const pathCount = (svg.match(/<path /g) ?? []).length;
    expect(pathCount).toBeGreaterThan(10);
  });

  it("commits the theme immediately when reducedMotion is enabled", () => {
    const commitTheme = vi.fn();
    runInkThemeTransition({
      origin: { x: 100, y: 100 },
      reducedMotion: true,
      targetTheme: "dark",
      commitTheme,
    });
    expect(commitTheme).toHaveBeenCalledTimes(1);
  });
});