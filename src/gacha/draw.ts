import { QUOTES } from "./quotes";
import { RARITY_META, RARITY_ORDER, type QuoteItem, type Rarity } from "./types";

export function getLocalDateKey(date: Date = new Date(), dayOffset = 0): string {
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate() + dayOffset);
  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, "0");
  const day = String(target.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getSecondsUntilMidnight(now: Date = new Date()): number {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, Math.ceil((nextMidnight.getTime() - now.getTime()) / 1000));
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function formatItalianDate(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "Oggi";
  const day = String(parsed.getDate()).padStart(2, "0");
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const year = parsed.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatQuoteNumber(id: number, total = 60): string {
  return `#${String(id).padStart(3, "0")}/${String(total).padStart(3, "0")}`;
}

export function secureRandomUnit(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const val = buf[0] ?? 0;
  return val / 0x100000000;
}

export function computeRemainingPools(ownedIds: ReadonlySet<number>): Record<Rarity, QuoteItem[]> {
  const pools: Record<Rarity, QuoteItem[]> = {
    common: [],
    rare: [],
    epic: [],
    legendary: [],
  };
  for (const quote of QUOTES) {
    if (!ownedIds.has(quote.id)) {
      pools[quote.rarity].push(quote);
    }
  }
  return pools;
}

export function drawQuote(
  ownedIds: ReadonlySet<number>,
  options?: {
    forcedRarity?: Rarity | null;
    randomUnit?: () => number;
  },
): QuoteItem | null {
  const pools = computeRemainingPools(ownedIds);
  const rng = options?.randomUnit ?? secureRandomUnit;

  const availableRarities = RARITY_ORDER.filter((rarity) => pools[rarity].length > 0);
  if (availableRarities.length === 0) return null;

  let selectedRarity: Rarity;
  if (options?.forcedRarity && pools[options.forcedRarity].length > 0) {
    selectedRarity = options.forcedRarity;
  } else {
    const totalWeight = availableRarities.reduce((sum, r) => sum + RARITY_META[r].weight, 0);
    const roll = rng() * totalWeight;
    let cumulative = 0;
    selectedRarity = availableRarities[availableRarities.length - 1] ?? "common";
    for (const rarity of availableRarities) {
      cumulative += RARITY_META[rarity].weight;
      if (roll < cumulative) {
        selectedRarity = rarity;
        break;
      }
    }
  }

  const pool = pools[selectedRarity];
  const index = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[index] ?? null;
}