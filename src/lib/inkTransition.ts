export interface InkOrigin {
  x: number;
  y: number;
}

export interface InkTransitionMetrics {
  originX: number;
  originY: number;
  startSize: number;
  endSize: number;
  maxDistance: number;
}

export interface RunInkThemeTransitionOptions {
  origin: InkOrigin;
  reducedMotion: boolean;
  targetTheme: "light" | "dark";
  commitTheme: () => void;
}

// ViewBox is 1000x1000 centered at (500, 500).
// Every radial sample on the main blot stays >= MIN_CORE_RADIUS_PX, so scaling
// the mask until MIN_CORE_RADIUS_RATIO * endSize > maxDistance guarantees 100%
// viewport coverage with zero unmasked corner pixels.
const VIEWBOX_SIZE = 1000;
const CENTER = 500;
export const MIN_CORE_RADIUS_RATIO = 0.25;
const TRANSITION_DURATION_MS = 560;
const FALLBACK_EXPAND_MS = 260;
const FALLBACK_FADE_MS = 220;

interface PolarSample {
  angleDeg: number;
  radius: number;
}

// Deterministic multi-scale organic ink blot contour (84 points):
// combines asymmetric macro pooling lobes, jagged ink fingers, and fine wet-paper ripples.
// Every sample is clamped to >= 265 (above MIN_CORE_RADIUS_RATIO * 1000 = 250) so the
// solid inner core is guaranteed to cover every viewport corner at endSize.
function generateBlotSamples(): PolarSample[] {
  const count = 84;
  const samples: PolarSample[] = [];

  // Prominent localized ink-splatter fingers (angle, height, angular spread)
  const fingers: ReadonlyArray<[number, number, number]> = [
    [14, 72, 9],
    [46, 86, 11],
    [84, 68, 8],
    [121, 90, 10],
    [156, 82, 9],
    [182, 96, 8],
    [201, 118, 9],
    [219, 88, 7],
    [234, 124, 10],
    [253, 108, 8],
    [269, 92, 9],
    [292, 78, 10],
    [325, 84, 9],
    [351, 74, 8],
  ];

  // Concave paper-bite inlets between ink fingers for unmistakable blot silhouette
  const inlets: ReadonlyArray<[number, number, number]> = [
    [30, 54, 7],
    [67, 58, 8],
    [104, 62, 7],
    [140, 56, 8],
    [170, 68, 6],
    [191, 74, 6],
    [211, 78, 6],
    [226, 72, 5],
    [244, 82, 6],
    [261, 68, 6],
    [281, 64, 7],
    [310, 58, 7],
    [339, 56, 7],
  ];

  const angularDist = (a: number, b: number) => {
    const diff = Math.abs(a - b) % 360;
    return diff > 180 ? 360 - diff : diff;
  };

  for (let i = 0; i < count; i++) {
    const angleDeg = (i * 360) / count;
    const rad = (angleDeg * Math.PI) / 180;

    let r =
      336 +
      22 * Math.sin(rad * 3 + 0.6) +
      18 * Math.cos(rad * 5 - 1.1) +
      14 * Math.sin(rad * 11 + 2.3) +
      11 * Math.cos(rad * 19 + 0.4) +
      7 * Math.sin(rad * 29 - 0.8);

    for (const [a, h, s] of fingers) {
      const d = angularDist(angleDeg, a);
      r += h * Math.exp(-(d * d) / (2 * s * s));
    }
    for (const [a, depth, s] of inlets) {
      const d = angularDist(angleDeg, a);
      r -= depth * Math.exp(-(d * d) / (2 * s * s));
    }

    samples.push({
      angleDeg,
      radius: Math.max(265, Math.min(472, Math.round(r * 10) / 10)),
    });
  }

  return samples;
}

const BLOT_SAMPLES: readonly PolarSample[] = generateBlotSamples();

interface InkDroplet {
  angleDeg: number;
  dist: number;
  len: number;
  width: number;
}

// Multi-scale organic teardrop ink splatters racing ahead of the expanding blot edge
const INK_DROPLETS: readonly InkDroplet[] = [
  { angleDeg: 13, dist: 466, len: 22, width: 10 },
  { angleDeg: 45, dist: 478, len: 20, width: 9 },
  { angleDeg: 83, dist: 464, len: 21, width: 10 },
  { angleDeg: 122, dist: 480, len: 22, width: 10 },
  { angleDeg: 155, dist: 476, len: 24, width: 11 },
  { angleDeg: 164, dist: 440, len: 13, width: 7 },
  { angleDeg: 174, dist: 414, len: 16, width: 9 },
  { angleDeg: 181, dist: 484, len: 26, width: 11 },
  { angleDeg: 187, dist: 452, len: 12, width: 7 },
  { angleDeg: 193, dist: 406, len: 18, width: 9 },
  { angleDeg: 199, dist: 488, len: 28, width: 12 },
  { angleDeg: 204, dist: 462, len: 14, width: 7 },
  { angleDeg: 210, dist: 388, len: 15, width: 9 },
  { angleDeg: 214, dist: 436, len: 11, width: 6 },
  { angleDeg: 219, dist: 472, len: 23, width: 10 },
  { angleDeg: 224, dist: 422, len: 13, width: 7 },
  { angleDeg: 229, dist: 458, len: 9, width: 6 },
  { angleDeg: 233, dist: 490, len: 29, width: 12 },
  { angleDeg: 238, dist: 464, len: 15, width: 8 },
  { angleDeg: 243, dist: 396, len: 17, width: 9 },
  { angleDeg: 248, dist: 446, len: 12, width: 6 },
  { angleDeg: 253, dist: 486, len: 26, width: 11 },
  { angleDeg: 258, dist: 450, len: 13, width: 7 },
  { angleDeg: 263, dist: 410, len: 15, width: 8 },
  { angleDeg: 269, dist: 476, len: 24, width: 10 },
  { angleDeg: 276, dist: 444, len: 12, width: 7 },
  { angleDeg: 292, dist: 470, len: 21, width: 10 },
  { angleDeg: 324, dist: 476, len: 19, width: 9 },
  { angleDeg: 350, dist: 468, len: 18, width: 9 },
];

function buildSmoothClosedPath(samples: readonly PolarSample[]): string {
  const pts = samples.map(({ angleDeg, radius }) => {
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: CENTER + Math.cos(rad) * radius,
      y: CENTER + Math.sin(rad) * radius,
    };
  });

  const n = pts.length;
  const first = pts[0];
  if (!first || n < 3) return "";

  const round = (v: number) => Math.round(v * 10) / 10;
  let d = `M ${round(first.x)} ${round(first.y)}`;

  // Catmull-Rom to cubic Bezier conversion for fluid, organic ink lobes
  const tension = 0.24;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]!;
    const p1 = pts[i]!;
    const p2 = pts[(i + 1) % n]!;
    const p3 = pts[(i + 2) % n]!;

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    d += ` C ${round(cp1x)} ${round(cp1y)}, ${round(cp2x)} ${round(cp2y)}, ${round(p2.x)} ${round(p2.y)}`;
  }

  return `${d} Z`;
}

function buildTeardropPath({ angleDeg, dist, len, width }: InkDroplet): string {
  const rad = (angleDeg * Math.PI) / 180;
  const cx = Math.round((CENTER + Math.cos(rad) * dist) * 10) / 10;
  const cy = Math.round((CENTER + Math.sin(rad) * dist) * 10) / 10;
  // Tapered tail pointing back toward blot center, rounded bulbous head flying outward
  const d = `M ${-len} 0 C ${-len * 0.3} ${-width * 0.65}, ${len * 0.55} ${-width}, ${len * 0.72} 0 C ${len * 0.55} ${width}, ${-len * 0.3} ${width * 0.65}, ${-len} 0 Z`;
  return `<path d="${d}" transform="translate(${cx} ${cy}) rotate(${angleDeg})"`;
}

export function buildInkBlotSvg(fill = "black"): string {
  const mainPath = buildSmoothClosedPath(BLOT_SAMPLES);
  const droplets = INK_DROPLETS.map((drop) => `${buildTeardropPath(drop)} fill="${fill}"/>`).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}"><path d="${mainPath}" fill="${fill}"/>${droplets}</svg>`;
}

export const INK_BLOT_MASK_URI = `url("data:image/svg+xml,${encodeURIComponent(buildInkBlotSvg("black"))}")`;

export function computeInkTransitionMetrics(
  origin: InkOrigin,
  viewport: { width: number; height: number },
): InkTransitionMetrics {
  const originX = Math.max(0, Math.min(viewport.width, origin.x));
  const originY = Math.max(0, Math.min(viewport.height, origin.y));
  const maxX = Math.max(originX, viewport.width - originX);
  const maxY = Math.max(originY, viewport.height - originY);
  const maxDistance = Math.hypot(maxX, maxY);
  const endSize = Math.ceil((maxDistance * 1.08) / MIN_CORE_RADIUS_RATIO);

  return {
    originX,
    originY,
    startSize: 28,
    endSize,
    maxDistance,
  };
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition?: () => void;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void | Promise<void>) => ViewTransitionLike;
};

let activeTransition: ViewTransitionLike | null = null;
let activeFallbackCleanup: (() => void) | null = null;

function runFallbackInkOverlay(
  metrics: InkTransitionMetrics,
  targetTheme: "light" | "dark",
  commitTheme: () => void,
): void {
  activeFallbackCleanup?.();

  const wrapper = document.createElement("div");
  wrapper.setAttribute("aria-hidden", "true");
  wrapper.className = targetTheme === "dark" ? "dark" : "";
  wrapper.style.position = "fixed";
  wrapper.style.inset = "0";
  wrapper.style.zIndex = "9999";
  wrapper.style.pointerEvents = "none";
  wrapper.style.overflow = "hidden";

  const blot = document.createElement("div");
  blot.style.position = "absolute";
  blot.style.left = `${metrics.originX}px`;
  blot.style.top = `${metrics.originY}px`;
  blot.style.width = `${metrics.endSize}px`;
  blot.style.height = `${metrics.endSize}px`;
  blot.style.marginLeft = `${-metrics.endSize / 2}px`;
  blot.style.marginTop = `${-metrics.endSize / 2}px`;
  blot.style.backgroundColor = "var(--color-background)";
  blot.style.maskImage = INK_BLOT_MASK_URI;
  blot.style.maskRepeat = "no-repeat";
  blot.style.maskSize = "100% 100%";
  blot.style.webkitMaskImage = INK_BLOT_MASK_URI;
  blot.style.webkitMaskRepeat = "no-repeat";
  blot.style.webkitMaskSize = "100% 100%";
  blot.style.transformOrigin = "center center";
  blot.style.willChange = "transform, opacity";

  wrapper.appendChild(blot);
  document.body.appendChild(wrapper);

  const initialScale = metrics.startSize / metrics.endSize;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    wrapper.remove();
    if (activeFallbackCleanup === cleanup) {
      activeFallbackCleanup = null;
    }
  };
  activeFallbackCleanup = cleanup;

  const expandAnim = blot.animate(
    [{ transform: `scale(${initialScale})` }, { transform: "scale(1)" }],
    {
      duration: FALLBACK_EXPAND_MS,
      easing: "cubic-bezier(0.2, 0.9, 0.3, 1)",
      fill: "forwards",
    },
  );

  expandAnim.onfinish = () => {
    if (cleaned) return;
    commitTheme();
    const fadeAnim = blot.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: FALLBACK_FADE_MS,
      easing: "ease-out",
      fill: "forwards",
    });
    fadeAnim.onfinish = cleanup;
    fadeAnim.oncancel = cleanup;
  };
  expandAnim.oncancel = cleanup;
}

export function runInkThemeTransition({
  origin,
  reducedMotion,
  targetTheme,
  commitTheme,
}: RunInkThemeTransitionOptions): void {
  if (typeof window === "undefined" || typeof document === "undefined" || reducedMotion) {
    commitTheme();
    return;
  }

  const metrics = computeInkTransitionMetrics(origin, {
    width: window.innerWidth,
    height: window.innerHeight,
  });

  const doc = document as DocumentWithViewTransition;
  if (typeof doc.startViewTransition !== "function") {
    runFallbackInkOverlay(metrics, targetTheme, commitTheme);
    return;
  }

  activeTransition?.skipTransition?.();

  const root = document.documentElement;
  root.style.setProperty("--ink-mask-image", INK_BLOT_MASK_URI);
  root.classList.add("ink-theme-transition");

  const transition = doc.startViewTransition(() => {
    commitTheme();
  });
  activeTransition = transition;

  transition.ready
    .then(() => {
      if (activeTransition !== transition) return;
      const halfStart = metrics.startSize / 2;
      const halfEnd = metrics.endSize / 2;

      root.animate(
        {
          maskSize: [`${metrics.startSize}px ${metrics.startSize}px`, `${metrics.endSize}px ${metrics.endSize}px`],
          maskPosition: [
            `${metrics.originX - halfStart}px ${metrics.originY - halfStart}px`,
            `${metrics.originX - halfEnd}px ${metrics.originY - halfEnd}px`,
          ],
        },
        {
          duration: TRANSITION_DURATION_MS,
          easing: "cubic-bezier(0.42, 0, 0.18, 1)",
          pseudoElement: "::view-transition-new(root)",
          fill: "both",
        },
      );
    })
    .catch(() => {
      // Transition skipped or aborted
    });

  transition.finished
    .catch(() => {
      // Ignore aborted transitions
    })
    .finally(() => {
      if (activeTransition === transition) {
        activeTransition = null;
        root.classList.remove("ink-theme-transition");
        root.style.removeProperty("--ink-mask-image");
      }
    });
}