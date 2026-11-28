import { RARITY_META, type Rarity } from "@/gacha/types";

interface RarityBadgeProps {
  rarity: Rarity;
  compact?: boolean;
}

const SWATCH_CLASS: Record<Rarity, string> = {
  common: "bg-foreground/30",
  rare: "bg-rarity-rare",
  epic: "bg-rarity-epic",
  legendary: "bg-rarity-legendary",
};

export function RarityBadge({ rarity, compact = false }: RarityBadgeProps) {
  const meta = RARITY_META[rarity];

  return (
    <span
      className="inline-flex items-center gap-2 border border-border bg-surface px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-foreground"
      aria-label={`Rarità ${meta.label} (${meta.squares} su 4)`}
    >
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <span
            key={i}
            className={`inline-block h-2 w-2 border border-border ${
              i < meta.squares ? SWATCH_CLASS[rarity] : "bg-transparent"
            }`}
          />
        ))}
      </span>
      {!compact && <span>{meta.label}</span>}
    </span>
  );
}