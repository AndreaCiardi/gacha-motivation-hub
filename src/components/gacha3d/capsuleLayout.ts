import type { Rarity } from "@/gacha/types";

export interface DomeCapsuleSlot {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  rarity: Rarity;
  phaseOffset: number;
}

export const CAPSULE_RADIUS = 0.175;
const DOME_CAPSULE_COUNT = 36;

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function buildRarityList(count: number, rng: () => number): Rarity[] {
  // Exact 60 / 25 / 12 / 3 distribution across 36 capsules: 22 common, 9 rare, 4 epic, 1 legendary
  const list: Rarity[] = [
    ...Array<Rarity>(22).fill("common"),
    ...Array<Rarity>(9).fill("rare"),
    ...Array<Rarity>(4).fill("epic"),
    ...Array<Rarity>(1).fill("legendary"),
  ].slice(0, count);

  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = list[i]!;
    list[i] = list[j]!;
    list[j] = tmp;
  }
  return list;
}

export function generateDomeCapsules(): DomeCapsuleSlot[] {
  const rng = createSeededRng(20260419);
  const rarities = buildRarityList(DOME_CAPSULE_COUNT, rng);

  // Dome interior: width 1.8 (-0.9..0.9), height 1.6 (y=1.62..3.22), depth 1.1 (-0.55..0.55)
  // Deterministic staggered 3D packing: 4 cols x 3 depth rows x 3 height layers = 36 capsules
  const cols = 4;
  const rows = 3;
  const layers = 3;
  const spacingX = 0.375;
  const spacingZ = 0.315;
  const spacingY = 0.335;
  const baseY = 1.64 + CAPSULE_RADIUS;

  const placed: DomeCapsuleSlot[] = [];
  let index = 0;

  for (let ly = 0; ly < layers; ly++) {
    const staggerX = ly % 2 === 1 ? 0.045 : -0.025;
    const staggerZ = ly % 2 === 1 ? -0.025 : 0.02;
    for (let rz = 0; rz < rows; rz++) {
      for (let cx = 0; cx < cols; cx++) {
        if (index >= DOME_CAPSULE_COUNT) break;
        const nx = (cx - (cols - 1) / 2) * spacingX + staggerX + (rng() - 0.5) * 0.04;
        const nz = (rz - (rows - 1) / 2) * spacingZ + staggerZ + (rng() - 0.5) * 0.035;
        const ny = baseY + ly * spacingY + (rng() - 0.5) * 0.025;

        placed.push({
          x: Math.max(-0.69, Math.min(0.69, nx)),
          y: Math.max(baseY, Math.min(2.96, ny)),
          z: Math.max(-0.34, Math.min(0.34, nz)),
          rx: (rng() - 0.5) * Math.PI * 1.4,
          ry: rng() * Math.PI * 2,
          rz: (rng() - 0.5) * Math.PI * 1.4,
          rarity: rarities[index] ?? "common",
          phaseOffset: rng() * Math.PI * 2,
        });
        index += 1;
      }
    }
  }

  return placed;
}