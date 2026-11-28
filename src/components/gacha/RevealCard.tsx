import { Check, Copy, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";

import { formatItalianDate, formatQuoteNumber } from "@/gacha/draw";
import { RARITY_META, TOTAL_QUOTES, type QuoteItem, type Rarity } from "@/gacha/types";
import { RarityBadge } from "./RarityBadge";

interface RevealCardProps {
  quote: QuoteItem;
  openedAt: string;
  reducedMotion: boolean;
  onClose: () => void;
}

const ACCENT_BAR_CLASS: Record<Rarity, string> = {
  common: "bg-rarity-common",
  rare: "bg-rarity-rare",
  epic: "bg-rarity-epic",
  legendary: "bg-rarity-legendary",
};

export function RevealCard({ quote, openedAt, reducedMotion, onClose }: RevealCardProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [quote.id]);

  const handleCopy = async () => {
    const textToCopy = `${quote.text} — CAPSULA ${formatQuoteNumber(quote.id, TOTAL_QUOTES)}`;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const meta = RARITY_META[quote.rarity];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-foreground/20 p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reveal-quote-text"
    >
      <motion.article
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="gacha-panel relative w-full max-w-lg"
      >
        {/* Top rarity indicator bar */}
        <div className={`h-1.5 w-full border-b border-border ${ACCENT_BAR_CLASS[quote.rarity]}`} />

        <div className="p-6 sm:p-8">
          {/* Header metadata row */}
          <div className="flex items-center justify-between gap-4">
            <RarityBadge rarity={quote.rarity} />
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs tracking-wider text-muted-foreground">
                {formatQuoteNumber(quote.id, TOTAL_QUOTES)}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Chiudi card"
                className="flex h-7 w-7 items-center justify-center border border-border bg-surface text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Main quote */}
          <blockquote
            id="reveal-quote-text"
            className="mt-8 text-2xl font-medium leading-snug tracking-tight text-foreground sm:text-[1.75rem]"
          >
            “{quote.text}”
          </blockquote>

          {/* Date and rarity footer */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            <span>Aperta il {formatItalianDate(openedAt)}</span>
            <span>{meta.probabilityLabel} probabilità</span>
          </div>

          {/* Actions */}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={onClose} className="gacha-btn-primary flex-1">
              Aggiungi e chiudi
            </button>
            <button type="button" onClick={handleCopy} className="gacha-btn sm:w-auto">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? "Copiata" : "Copia frase"}</span>
            </button>
          </div>
        </div>
      </motion.article>
    </div>
  );
}