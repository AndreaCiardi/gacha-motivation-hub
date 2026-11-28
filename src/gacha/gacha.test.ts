import { describe, expect, it } from "vitest";

import { drawQuote, formatCountdown, getLocalDateKey } from "./draw";
import { QUOTES } from "./quotes";
import { parsePersistedState } from "./storage";
import { TOTAL_QUOTES } from "./types";

describe("CAPSULA quotes catalog", () => {
  it("contains exactly 60 unique quotes with exact 30/16/10/4 rarity counts and max 140 chars", () => {
    expect(QUOTES).toHaveLength(TOTAL_QUOTES);

    const ids = new Set<number>();
    const counts = { common: 0, rare: 0, epic: 0, legendary: 0 };

    for (const q of QUOTES) {
      ids.add(q.id);
      counts[q.rarity] += 1;
      expect(q.text.length).toBeGreaterThan(10);
      expect(q.text.length).toBeLessThanOrEqual(140);
    }

    expect(ids.size).toBe(60);
    expect(counts).toEqual({ common: 30, rare: 16, epic: 10, legendary: 4 });
  });
});

describe("CAPSULA draw logic", () => {
  it("never produces duplicates across all 60 consecutive draws and returns null on the 61st", () => {
    const owned = new Set<number>();
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };

    for (let i = 0; i < TOTAL_QUOTES; i++) {
      const drawn = drawQuote(owned, { randomUnit: rng });
      expect(drawn).not.toBeNull();
      expect(owned.has(drawn!.id)).toBe(false);
      owned.add(drawn!.id);
    }

    expect(owned.size).toBe(TOTAL_QUOTES);
    expect(drawQuote(owned, { randomUnit: rng })).toBeNull();
  });

  it("redistributes probability proportionally when common quotes are exhausted", () => {
    const allCommonIds = new Set(QUOTES.filter((q) => q.rarity === "common").map((q) => q.id));
    // Remaining weights: rare 25, epic 12, legendary 3 -> total 40
    // Roll 0.0 -> rare; roll 0.7 (28/40) -> epic; roll 0.98 (39.2/40) -> legendary
    const rareDraw = drawQuote(allCommonIds, { randomUnit: () => 0.1 });
    const epicDraw = drawQuote(allCommonIds, { randomUnit: () => 0.7 });
    const legendaryDraw = drawQuote(allCommonIds, { randomUnit: () => 0.98 });

    expect(rareDraw?.rarity).toBe("rare");
    expect(epicDraw?.rarity).toBe("epic");
    expect(legendaryDraw?.rarity).toBe("legendary");
  });
});

describe("CAPSULA local date & storage resilience", () => {
  it("formats local YYYY-MM-DD and HH:MM:SS countdown cleanly", () => {
    const d = new Date(2026, 3, 5, 23, 59, 0);
    expect(getLocalDateKey(d)).toBe("2026-04-05");
    expect(getLocalDateKey(d, 1)).toBe("2026-04-06");
    expect(formatCountdown(3661)).toBe("01:01:01");
  });

  it("recovers safely from corrupted storage payloads and deduplicates valid items", () => {
    const invalidJson = parsePersistedState("{broken");
    expect(invalidJson.corrupted).toBe(true);
    expect(invalidJson.state.collection).toEqual([]);

    const partial = parsePersistedState(
      JSON.stringify({
        version: 1,
        collection: [
          { id: 1, openedAt: "2026-04-05T10:00:00.000Z" },
          { id: 1, openedAt: "2026-04-05T10:05:00.000Z" },
          { id: 999, openedAt: "2026-04-05T10:06:00.000Z" },
        ],
        lastOpenDay: "2026-04-05",
        muted: true,
      }),
    );
    expect(partial.corrupted).toBe(true);
    expect(partial.state.collection).toHaveLength(1);
    expect(partial.state.lastOpenDay).toBe("2026-04-05");
    expect(partial.state.muted).toBe(true);
  });
});