import { create } from "zustand";

import { gachaAudio } from "./audio";
import { drawQuote, getLocalDateKey } from "./draw";
import { QUOTES, QUOTES_BY_ID } from "./quotes";
import {
  createEmptyPersistedState,
  loadPersistedState,
  savePersistedState,
} from "./storage";
import {
  TOTAL_QUOTES,
  type CollectionEntry,
  type MachinePhase,
  type PersistedGachaState,
  type QuoteItem,
  type Rarity,
} from "./types";

interface GachaStoreState {
  initialized: boolean;
  sceneReady: boolean;
  phase: MachinePhase;
  collection: CollectionEntry[];
  lastOpenDay: string | null;
  muted: boolean;
  activeQuote: QuoteItem | null;
  activeOpenedAt: string | null;
  collectionOpen: boolean;
  howItWorksOpen: boolean;
  selectedCollectionId: number | null;
  storageWarning: string | null;
  dayOffset: number;
  forcedRarity: Rarity | null;

  hydrateFromStorage: () => void;
  applyExternalSync: (synced: PersistedGachaState) => void;
  markSceneReady: () => void;
  startDispense: () => boolean;
  finishDispense: () => void;
  startOpening: () => void;
  finishOpening: () => void;
  closeRevealCard: () => void;
  openTodayQuote: () => void;
  toggleMute: () => void;
  setCollectionOpen: (open: boolean) => void;
  setHowItWorksOpen: (open: boolean) => void;
  setSelectedCollectionId: (id: number | null) => void;
  checkMidnightReset: () => void;

  // Dev-only helpers
  devResetData: () => void;
  devSetForcedRarity: (rarity: Rarity | null) => void;
  devSimulateNextDay: () => void;
  devFillAlmostAll: () => void;
}

function resolveIdlePhase(
  collection: CollectionEntry[],
  lastOpenDay: string | null,
  todayKey: string,
): MachinePhase {
  if (collection.length >= TOTAL_QUOTES) return "allCollected";
  if (lastOpenDay === todayKey) return "used";
  return "available";
}

function findTodayEntry(collection: CollectionEntry[]): CollectionEntry | null {
  if (collection.length === 0) return null;
  return collection[collection.length - 1] ?? null;
}

export const useGachaStore = create<GachaStoreState>((set, get) => ({
  initialized: false,
  sceneReady: false,
  phase: "loading",
  collection: [],
  lastOpenDay: null,
  muted: false,
  activeQuote: null,
  activeOpenedAt: null,
  collectionOpen: false,
  howItWorksOpen: false,
  selectedCollectionId: null,
  storageWarning: null,
  dayOffset: 0,
  forcedRarity: null,

  hydrateFromStorage: () => {
    const { state, warning } = loadPersistedState();
    gachaAudio.setMuted(state.muted);
    const todayKey = getLocalDateKey(new Date(), get().dayOffset);
    const idlePhase = resolveIdlePhase(state.collection, state.lastOpenDay, todayKey);
    const latest = findTodayEntry(state.collection);
    const latestQuote = latest ? (QUOTES_BY_ID.get(latest.id) ?? null) : null;
    set({
      initialized: true,
      collection: state.collection,
      lastOpenDay: state.lastOpenDay,
      muted: state.muted,
      storageWarning: warning,
      activeQuote: state.lastOpenDay === todayKey ? latestQuote : null,
      activeOpenedAt: state.lastOpenDay === todayKey && latest ? latest.openedAt : null,
      phase: get().sceneReady ? idlePhase : "loading",
    });
  },

  applyExternalSync: (synced) => {
    gachaAudio.setMuted(synced.muted);
    const { phase, dayOffset, sceneReady } = get();
    const todayKey = getLocalDateKey(new Date(), dayOffset);
    const idlePhase = resolveIdlePhase(synced.collection, synced.lastOpenDay, todayKey);
    const latest = findTodayEntry(synced.collection);
    const latestQuote = latest ? (QUOTES_BY_ID.get(latest.id) ?? null) : null;

    const isAnimating = phase === "dispensing" || phase === "capsuleReady" || phase === "opening";
    set({
      collection: synced.collection,
      lastOpenDay: synced.lastOpenDay,
      muted: synced.muted,
      activeQuote: synced.lastOpenDay === todayKey ? latestQuote : get().activeQuote,
      activeOpenedAt: synced.lastOpenDay === todayKey && latest ? latest.openedAt : get().activeOpenedAt,
      phase: !sceneReady ? "loading" : isAnimating ? phase : idlePhase,
    });
  },

  markSceneReady: () => {
    const { initialized, collection, lastOpenDay, dayOffset, phase } = get();
    if (phase !== "loading") {
      set({ sceneReady: true });
      return;
    }
    if (!initialized) {
      set({ sceneReady: true });
      return;
    }
    const todayKey = getLocalDateKey(new Date(), dayOffset);
    set({
      sceneReady: true,
      phase: resolveIdlePhase(collection, lastOpenDay, todayKey),
    });
  },

  startDispense: () => {
    const state = get();
    if (state.phase !== "available") return false;

    gachaAudio.unlock();

    // Re-read storage to prevent two simultaneous draws in separate tabs
    const latestDisk = loadPersistedState();
    const todayKey = getLocalDateKey(new Date(), state.dayOffset);
    const currentCollection = latestDisk.storageAvailable
      ? latestDisk.state.collection
      : state.collection;
    const currentLastDay = latestDisk.storageAvailable
      ? latestDisk.state.lastOpenDay
      : state.lastOpenDay;

    if (currentCollection.length >= TOTAL_QUOTES) {
      set({ collection: currentCollection, lastOpenDay: currentLastDay, phase: "allCollected" });
      return false;
    }
    if (currentLastDay === todayKey) {
      const latest = findTodayEntry(currentCollection);
      set({
        collection: currentCollection,
        lastOpenDay: currentLastDay,
        activeQuote: latest ? (QUOTES_BY_ID.get(latest.id) ?? null) : null,
        activeOpenedAt: latest ? latest.openedAt : null,
        phase: "used",
      });
      return false;
    }

    const ownedIds = new Set(currentCollection.map((entry) => entry.id));
    const drawn = drawQuote(ownedIds, { forcedRarity: state.forcedRarity });
    if (!drawn) {
      set({ phase: "allCollected" });
      return false;
    }

    const openedAt = new Date().toISOString();
    const nextCollection: CollectionEntry[] = [...currentCollection, { id: drawn.id, openedAt }];
    const saved = savePersistedState({
      version: 1,
      collection: nextCollection,
      lastOpenDay: todayKey,
      muted: state.muted,
    });

    set({
      collection: nextCollection,
      lastOpenDay: todayKey,
      activeQuote: drawn,
      activeOpenedAt: openedAt,
      phase: "dispensing",
      storageWarning: saved
        ? state.storageWarning
        : "Archiviazione locale non disponibile: i progressi non verranno salvati alla chiusura.",
    });
    return true;
  },

  finishDispense: () => {
    if (get().phase === "dispensing") {
      set({ phase: "capsuleReady" });
    }
  },

  startOpening: () => {
    if (get().phase !== "capsuleReady") return;
    gachaAudio.unlock();
    set({ phase: "opening" });
  },

  finishOpening: () => {
    if (get().phase !== "opening") return;
    const quote = get().activeQuote;
    if (quote) {
      gachaAudio.playReveal(quote.rarity);
    }
    set({ phase: "revealed" });
  },

  closeRevealCard: () => {
    const { phase, collection, lastOpenDay, dayOffset } = get();
    if (phase !== "revealed") return;
    const todayKey = getLocalDateKey(new Date(), dayOffset);
    set({ phase: resolveIdlePhase(collection, lastOpenDay, todayKey) });
  },

  openTodayQuote: () => {
    const { collection, activeQuote } = get();
    if (activeQuote) {
      set({ phase: "revealed" });
      return;
    }
    const latest = findTodayEntry(collection);
    if (!latest) return;
    const quote = QUOTES_BY_ID.get(latest.id) ?? null;
    if (!quote) return;
    set({ activeQuote: quote, activeOpenedAt: latest.openedAt, phase: "revealed" });
  },

  toggleMute: () => {
    gachaAudio.unlock();
    const nextMuted = !get().muted;
    gachaAudio.setMuted(nextMuted);
    savePersistedState({
      version: 1,
      collection: get().collection,
      lastOpenDay: get().lastOpenDay,
      muted: nextMuted,
    });
    set({ muted: nextMuted });
  },

  setCollectionOpen: (open) =>
    set({
      collectionOpen: open,
      howItWorksOpen: open ? false : get().howItWorksOpen,
      selectedCollectionId: open ? get().selectedCollectionId : null,
    }),

  setHowItWorksOpen: (open) =>
    set({
      howItWorksOpen: open,
      collectionOpen: open ? false : get().collectionOpen,
    }),

  setSelectedCollectionId: (id) => set({ selectedCollectionId: id }),

  checkMidnightReset: () => {
    const { phase, lastOpenDay, collection, dayOffset } = get();
    if (phase !== "used") return;
    const todayKey = getLocalDateKey(new Date(), dayOffset);
    if (lastOpenDay !== todayKey && collection.length < TOTAL_QUOTES) {
      set({ phase: "available", activeQuote: null, activeOpenedAt: null });
    }
  },

  devResetData: () => {
    const empty = createEmptyPersistedState();
    empty.muted = get().muted;
    savePersistedState(empty);
    set({
      collection: [],
      lastOpenDay: null,
      activeQuote: null,
      activeOpenedAt: null,
      dayOffset: 0,
      selectedCollectionId: null,
      phase: get().sceneReady ? "available" : "loading",
    });
  },

  devSetForcedRarity: (rarity) => set({ forcedRarity: rarity }),

  devSimulateNextDay: () => {
    const nextOffset = get().dayOffset + 1;
    const { collection, lastOpenDay, sceneReady } = get();
    const todayKey = getLocalDateKey(new Date(), nextOffset);
    set({
      dayOffset: nextOffset,
      activeQuote: null,
      activeOpenedAt: null,
      phase: sceneReady ? resolveIdlePhase(collection, lastOpenDay, todayKey) : "loading",
    });
  },

  devFillAlmostAll: () => {
    const now = new Date().toISOString();
    const almostAll: CollectionEntry[] = QUOTES.slice(0, TOTAL_QUOTES - 1).map((q) => ({
      id: q.id,
      openedAt: now,
    }));
    savePersistedState({
      version: 1,
      collection: almostAll,
      lastOpenDay: null,
      muted: get().muted,
    });
    set({
      collection: almostAll,
      lastOpenDay: null,
      activeQuote: null,
      activeOpenedAt: null,
      phase: get().sceneReady ? "available" : "loading",
    });
  },
}));