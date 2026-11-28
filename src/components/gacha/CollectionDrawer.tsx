import { Check, Copy, X } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";

import { formatItalianDate, formatQuoteNumber } from "@/gacha/draw";
import { QUOTES, QUOTES_BY_ID } from "@/gacha/quotes";
import { useGachaStore } from "@/gacha/store";
import { RARITY_META, RARITY_ORDER, TOTAL_QUOTES, type Rarity } from "@/gacha/types";
import { RarityBadge } from "./RarityBadge";

interface CollectionDrawerProps {
  reducedMotion: boolean;
  onClose: () => void;
}

type FilterValue = "all" | Rarity;

export function CollectionDrawer({ reducedMotion, onClose }: CollectionDrawerProps) {
  const collection = useGachaStore((s) => s.collection);
  const selectedId = useGachaStore((s) => s.selectedCollectionId);
  const setSelectedId = useGachaStore((s) => s.setSelectedCollectionId);

  const [filter, setFilter] = useState<FilterValue>("all");
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const ownedMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const entry of collection) {
      map.set(entry.id, entry.openedAt);
    }
    return map;
  }, [collection]);

  const countsByRarity = useMemo(() => {
    const counts: Record<Rarity, number> = { common: 0, rare: 0, epic: 0, legendary: 0 };
    for (const entry of collection) {
      const q = QUOTES_BY_ID.get(entry.id);
      if (q) counts[q.rarity] += 1;
    }
    return counts;
  }, [collection]);

  const visibleQuotes = useMemo(
    () => (filter === "all" ? QUOTES : QUOTES.filter((q) => q.rarity === filter)),
    [filter],
  );

  const selectedQuote = selectedId !== null ? (QUOTES_BY_ID.get(selectedId) ?? null) : null;
  const selectedOpenedAt = selectedId !== null ? (ownedMap.get(selectedId) ?? null) : null;

  const handleCopy = async (id: number, text: string) => {
    try {
      await navigator.clipboard.writeText(`${text} — CAPSULA ${formatQuoteNumber(id, TOTAL_QUOTES)}`);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-foreground/20">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label="Collezione frasi"
        initial={reducedMotion ? { opacity: 0 } : { x: 420 }}
        animate={{ x: 0, opacity: 1 }}
        exit={reducedMotion ? { opacity: 0 } : { x: 420 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="flex h-full w-full flex-col border-l border-border bg-background lg:w-[420px]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border bg-surface px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Collezione</h2>
            <p className="font-mono text-xs text-muted-foreground">
              {collection.length}/{TOTAL_QUOTES} frasi scoperte
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi collezione"
            className="flex h-8 w-8 items-center justify-center border border-border bg-background text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Per-rarity breakdown bar */}
        <div className="grid grid-cols-4 border-b border-border bg-surface">
          {RARITY_ORDER.map((r, idx) => (
            <div
              key={r}
              className={`px-3 py-2.5 text-center ${idx > 0 ? "border-l border-border" : ""}`}
            >
              <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {RARITY_META[r].label}
              </div>
              <div className="mt-0.5 font-mono text-xs font-medium text-foreground">
                {countsByRarity[r]}/{RARITY_META[r].totalCount}
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-1.5 border-b border-border px-6 py-3">
          {(["all", ...RARITY_ORDER] as const).map((value) => {
            const active = filter === value;
            const label = value === "all" ? "Tutte" : RARITY_META[value].pluralLabel;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={active}
                className={`border border-border px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "bg-surface text-foreground hover:bg-muted"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Selected owned quote detail banner */}
        {selectedQuote && selectedOpenedAt && (
          <div className="border-b border-border bg-surface px-6 py-5">
            <div className="flex items-center justify-between gap-2">
              <RarityBadge rarity={selectedQuote.rarity} />
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              >
                Chiudi dettaglio
              </button>
            </div>
            <p className="mt-3 text-base font-medium leading-snug text-foreground">
              “{selectedQuote.text}”
            </p>
            <div className="mt-4 flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
              <span>
                {formatQuoteNumber(selectedQuote.id, TOTAL_QUOTES)} · {formatItalianDate(selectedOpenedAt)}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(selectedQuote.id, selectedQuote.text)}
                className="inline-flex items-center gap-1 border border-border bg-background px-2 py-1 text-[10px] uppercase tracking-wider text-foreground hover:bg-primary hover:text-primary-foreground"
              >
                {copiedId === selectedQuote.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copiedId === selectedQuote.id ? "Copiata" : "Copia"}</span>
              </button>
            </div>
          </div>
        )}

        {/* Scrollable 60-slot grid */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {collection.length === 0 && (
            <div className="mb-5 border border-border bg-surface px-4 py-4 text-center">
              <p className="text-sm font-medium text-foreground">La tua prima pallina ti aspetta</p>
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                Gira la manopola per sbloccare il primo slot della collezione.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            {visibleQuotes.map((quote) => {
              const openedAt = ownedMap.get(quote.id);
              const isOwned = openedAt !== undefined;
              const isSelected = selectedId === quote.id;

              if (!isOwned) {
                return (
                  <div
                    key={quote.id}
                    className="flex min-h-[104px] flex-col justify-between border border-dashed border-muted-foreground/60 bg-background p-3"
                    aria-label={`Slot ${quote.id} non ancora scoperto`}
                  >
                    <span className="font-mono text-[10px] text-muted-foreground">
                      #{String(quote.id).padStart(3, "0")}
                    </span>
                    <span className="text-center font-mono text-lg text-muted-foreground" aria-hidden="true">
                      ?
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground/70">
                      Da scoprire
                    </span>
                  </div>
                );
              }

              return (
                <button
                  key={quote.id}
                  type="button"
                  onClick={() => setSelectedId(isSelected ? null : quote.id)}
                  className={`flex min-h-[104px] flex-col justify-between border p-3 text-left transition-colors ${
                    isSelected
                      ? "border-border bg-primary text-primary-foreground"
                      : "border-border bg-surface text-foreground hover:bg-muted"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[10px] opacity-75">
                      #{String(quote.id).padStart(3, "0")}
                    </span>
                    <RarityBadge rarity={quote.rarity} compact />
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-snug">{quote.text}</p>
                  <span className="mt-2 font-mono text-[10px] opacity-70">
                    {formatItalianDate(openedAt)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </motion.aside>
    </div>
  );
}