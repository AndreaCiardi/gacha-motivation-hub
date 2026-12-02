import * as THREE from "three";

import type { Rarity } from "@/gacha/types";

export type Vec3 = [number, number, number];

export const MARBLE_COLORS = ["#F3EBDD", "#2F66B8", "#8C4FB5", "#E6A817"] as const;

export const RARITY_COLOR: Record<Rarity, string> = {
  common: "#F3EBDD",
  rare: "#2F66B8",
  epic: "#8C4FB5",
  legendary: "#E6A817",
};

export const PAINT = {
  terracotta: "#D0603C",
  navy: "#24466B",
  sage: "#8FAE95",
} as const;

/** Tower position and yaw: left two thirds of the screen, rotated 45 degrees toward the bowl. */
export const TOWER_POS: Vec3 = [-2.1, 0, -0.2];
export const TOWER_YAW = Math.PI / 4;
export const BOWL_POS = new THREE.Vector3(4.0, 0, 0.35);

/** Marbles resting in the hopper: [x, y, z, colorIndex] in tower local space. */
export const HOPPER_MARBLES: readonly [number, number, number, number][] = [
  [-0.03, 3.4, -0.47, 1],
  [0.2, 3.4, 0.22, 1],
  [-0.44, 3.4, 0.21, 1],
  [0.16, 3.4, 0.67, 0],
  [-0.44, 3.4, -0.41, 0],
  [-0.36, 3.42, 0.64, 0],
  [0.42, 3.4, -0.5, 0],
  [0.69, 3.43, -0.02, 2],
  [0.55, 3.53, 0.39, 1],
  [-0.71, 3.53, -0.09, 1],
  [-0.04, 3.51, -0.08, 1],
  [0.17, 3.69, -0.69, 1],
  [-0.32, 3.7, -0.68, 0],
  [-0.65, 3.73, 0.32, 1],
  [0.34, 3.67, -0.17, 0],
  [-0.23, 3.72, 0.35, 3],
  [0.2, 3.77, 0.47, 0],
  [-0.4, 3.84, -0.15, 2],
  [0.73, 3.89, 0.16, 0],
  [-0.22, 3.92, 0.69, 1],
  [0.63, 3.89, -0.39, 0],
  [0.07, 3.95, 0.02, 1],
  [-0.06, 4.0, -0.44, 2],
  [-0.44, 4.09, 0.16, 0],
  [-0.48, 4.1, -0.54, 0],
  [0.49, 4.06, 0.52, 3],
  [0.49, 4.16, -0.09, 1],
  [0.29, 4.11, -0.64, 0],
  [-0.07, 4.13, 0.39, 3],
  [-0.69, 4.22, -0.22, 3],
  [-0.26, 4.31, -0.14, 0],
  [-0.55, 4.34, 0.5, 1],
  [0.19, 4.31, 0.13, 0],
  [0.14, 4.39, -0.36, 0],
  [-0.01, 4.31, 0.75, 1],
  [-0.1, 4.35, -0.69, 0],
  [0.65, 4.34, 0.23, 1],
  [0.61, 4.42, -0.36, 0],
  [-0.67, 4.54, 0.11, 0],
  [-0.1, 4.53, 0.32, 2],
  [0.32, 4.52, 0.61, 1],
  [-0.5, 4.53, -0.39, 1],
];

const HELIX_TURNS = 2.25;

/** Point on the spiral ramp. p = 0 top, p = 1 bottom (front of the tower). */
export function helixPoint(p: number, radius: number, lift: number): THREE.Vector3 {
  const a = -Math.PI / 2 - HELIX_TURNS * Math.PI * 2 * (1 - p);
  return new THREE.Vector3(radius * Math.cos(a), 3.0 - 2.35 * p + lift, -radius * Math.sin(a));
}

/** World-space centre line of the wavy rail, from the foot of the tower to the bowl. */
export const RAIL_POINTS: readonly THREE.Vector3[] = [
  new THREE.Vector3(-1.358, 0.66, 0.542),
  new THREE.Vector3(-0.2, 0.52, 0.9),
  new THREE.Vector3(0.7, 0.45, 1.45),
  new THREE.Vector3(1.55, 0.38, 0.5),
  new THREE.Vector3(2.4, 0.34, 1.25),
  new THREE.Vector3(3.25, 0.34, 0.55),
];

/** Full path of the dispensed marble (spiral, then rail, then bowl). */
export function buildMarblePath(): THREE.CatmullRomCurve3 {
  const yaw = new THREE.Euler(0, TOWER_YAW, 0);
  const offset = new THREE.Vector3(...TOWER_POS);
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 28; i++) {
    points.push(
      helixPoint(i / 28, 0.74, 0.12)
        .applyEuler(yaw)
        .add(offset),
    );
  }
  for (const p of RAIL_POINTS) points.push(p.clone().add(new THREE.Vector3(0, 0.18, 0)));
  points.push(new THREE.Vector3(BOWL_POS.x - 0.1, 0.55, BOWL_POS.z));
  return new THREE.CatmullRomCurve3(points, false, "centripetal");
}

/** Procedural wood grain, so that no image file has to be uploaded. */
export function makeWoodTexture(light: string, dark: string, seed: number): THREE.CanvasTexture {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = dark;
  for (let i = 0; i < 150; i++) {
    const y = rnd() * size;
    const amp = 2 + rnd() * 9;
    const phase = rnd() * 6.28;
    ctx.globalAlpha = 0.06 + rnd() * 0.28;
    ctx.lineWidth = 0.6 + rnd() * 3.4;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const yy = y + Math.sin((x / size) * 6.28 + phase) * amp + (rnd() - 0.5) * 1.6;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
