export type Rarity = "common" | "rare" | "epic" | "legendary";

export interface QuoteItem {
  id: number;
  rarity: Rarity;
  text: string;
}

export interface CollectionEntry {
  id: number;
  openedAt: string;
}

export interface PersistedGachaState {
  version: 1;
  collection: CollectionEntry[];
  lastOpenDay: string | null;
  muted: boolean;
}

export type MachinePhase =
  | "loading"
  | "available"
  | "dispensing"
  | "capsuleReady"
  | "opening"
  | "revealed"
  | "used"
  | "allCollected";

export interface RarityMeta {
  key: Rarity;
  label: string;
  pluralLabel: string;
  weight: number;
  probabilityLabel: string;
  hex: string;
  squares: number;
  totalCount: number;
}

export const RARITY_ORDER: readonly Rarity[] = ["common", "rare", "epic", "legendary"] as const;

export const RARITY_META: Record<Rarity, RarityMeta> = {
  common: {
    key: "common",
    label: "Comune",
    pluralLabel: "Comuni",
    weight: 60,
    probabilityLabel: "60%",
    hex: "#E8E6E1",
    squares: 1,
    totalCount: 30,
  },
  rare: {
    key: "rare",
    label: "Rara",
    pluralLabel: "Rare",
    weight: 25,
    probabilityLabel: "25%",
    hex: "#2F6BFF",
    squares: 2,
    totalCount: 16,
  },
  epic: {
    key: "epic",
    label: "Epica",
    pluralLabel: "Epiche",
    weight: 12,
    probabilityLabel: "12%",
    hex: "#8B3DFF",
    squares: 3,
    totalCount: 10,
  },
  legendary: {
    key: "legendary",
    label: "Leggendaria",
    pluralLabel: "Leggendarie",
    weight: 3,
    probabilityLabel: "3%",
    hex: "#D4A017",
    squares: 4,
    totalCount: 4,
  },
};

export const TOTAL_QUOTES = 60;