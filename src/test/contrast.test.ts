import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * The design tokens in src/styles.css carry the app's accessibility floor:
 * the muted gray used for the subtitle and the countdown must stay readable
 * (WCAG AA, 4.5:1) on both surfaces it sits on, and the decorative wordmark
 * must stay a subtle shade away from the background.
 */

const css = readFileSync(path.join(process.cwd(), "src/styles.css"), "utf8");
const rootBlock = css.slice(css.indexOf(":root {"), css.indexOf(".dark {"));

function token(name: string): [number, number, number] {
  const match = rootBlock.match(new RegExp(`--${name}:\\s*oklch\\(([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)\\)`));
  if (!match) throw new Error(`--${name} not found as an oklch() value in :root`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function relativeLuminance([L, C, H]: [number, number, number]): number {
  const h = (H * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const gamma = (v: number) => {
    const x = Math.min(1, Math.max(0, v));
    return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
  };
  const r = gamma(rgb[0] ?? 0);
  const g = gamma(rgb[1] ?? 0);
  const bl = gamma(rgb[2] ?? 0);
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;}

function contrast(a: [number, number, number], b: [number, number, number]): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe("design token contrast", () => {
  const background = token("background");
  const surface = token("surface");
  const muted = token("muted-foreground");

  it("keeps the muted gray at WCAG AA on the page background", () => {
    expect(contrast(muted, background)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the muted gray at WCAG AA on raised surfaces", () => {
    expect(contrast(muted, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the wordmark a subtle shade off the background", () => {
    const wordmark = token("wordmark");
    const ratio = contrast(wordmark, background);
    expect(ratio).toBeGreaterThan(1.02);
    expect(ratio).toBeLessThan(2.5);
  });
});
