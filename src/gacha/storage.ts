import { QUOTES_BY_ID } from "./quotes";
import type { CollectionEntry, PersistedGachaState } from "./types";

export const STORAGE_KEY = "gacha.v1";
const SYNC_CHANNEL_NAME = "gacha.v1.sync";

export interface StorageLoadResult {
  state: PersistedGachaState;
  warning: string | null;
  storageAvailable: boolean;
}

export function createEmptyPersistedState(): PersistedGachaState {
  return {
    version: 1,
    collection: [],
    lastOpenDay: null,
    muted: false,
  };
}

function isDateKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function parsePersistedState(raw: string): { state: PersistedGachaState; corrupted: boolean } {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { state: createEmptyPersistedState(), corrupted: true };
    }
    const record = parsed as Record<string, unknown>;
    if (record["version"] !== 1) {
      return { state: createEmptyPersistedState(), corrupted: true };
    }
    const rawCollection = Array.isArray(record["collection"]) ? record["collection"] : null;
    if (!rawCollection) {
      return { state: createEmptyPersistedState(), corrupted: true };
    }

    const seen = new Set<number>();
    const collection: CollectionEntry[] = [];
    let corrupted = false;

    for (const item of rawCollection) {
      if (!item || typeof item !== "object") {
        corrupted = true;
        continue;
      }
      const entry = item as Record<string, unknown>;
      const id = entry["id"];
      const openedAt = entry["openedAt"];
      if (
        typeof id === "number" &&
        Number.isInteger(id) &&
        QUOTES_BY_ID.has(id) &&
        !seen.has(id) &&
        typeof openedAt === "string"
      ) {
        seen.add(id);
        collection.push({ id, openedAt });
      } else {
        corrupted = true;
      }
    }

    const lastOpenDay = isDateKey(record["lastOpenDay"]) ? record["lastOpenDay"] : null;
    if (record["lastOpenDay"] !== null && record["lastOpenDay"] !== undefined && lastOpenDay === null) {
      corrupted = true;
    }
    const muted = typeof record["muted"] === "boolean" ? record["muted"] : false;

    return {
      state: { version: 1, collection, lastOpenDay, muted },
      corrupted,
    };
  } catch {
    return { state: createEmptyPersistedState(), corrupted: true };
  }
}

export function loadPersistedState(): StorageLoadResult {
  if (typeof window === "undefined") {
    return { state: createEmptyPersistedState(), warning: null, storageAvailable: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return { state: createEmptyPersistedState(), warning: null, storageAvailable: true };
    }
    const { state, corrupted } = parsePersistedState(raw);
    if (corrupted) {
      savePersistedState(state);
      return {
        state,
        warning: "Alcuni dati salvati erano danneggiati e sono stati ripristinati automaticamente.",
        storageAvailable: true,
      };
    }
    return { state, warning: null, storageAvailable: true };
  } catch {
    return {
      state: createEmptyPersistedState(),
      warning: "Archiviazione locale non disponibile: i progressi non verranno salvati alla chiusura.",
      storageAvailable: false,
    };
  }
}

export function savePersistedState(state: PersistedGachaState): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    notifyOtherTabs(state);
    return true;
  } catch {
    return false;
  }
}

function notifyOtherTabs(state: PersistedGachaState): void {
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channel.postMessage(state);
    channel.close();
  } catch {
    // BroadcastChannel unavailable in restricted contexts
  }
}

export function subscribeCrossTabSync(onUpdate: (state: PersistedGachaState) => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    if (event.newValue === null) {
      onUpdate(createEmptyPersistedState());
      return;
    }
    const { state } = parsePersistedState(event.newValue);
    onUpdate(state);
  };
  window.addEventListener("storage", handleStorage);

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<unknown>) => {
        if (event.data && typeof event.data === "object") {
          const { state } = parsePersistedState(JSON.stringify(event.data));
          onUpdate(state);
        }
      };
    } catch {
      channel = null;
    }
  }

  return () => {
    window.removeEventListener("storage", handleStorage);
    if (channel) channel.close();
  };
}