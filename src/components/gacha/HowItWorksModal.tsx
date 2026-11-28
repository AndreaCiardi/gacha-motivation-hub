import { X } from "lucide-react";
import { motion } from "motion/react";

import { RARITY_META, RARITY_ORDER } from "@/gacha/types";
import { RarityBadge } from "./RarityBadge";

interface HowItWorksModalProps {
  reducedMotion: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    num: "01",
    title: "Gira",
    desc: "Clicca la manopola sulla macchinetta o usa il pulsante in basso. Hai una pallina disponibile ogni giorno.",
  },
  {
    num: "02",
    title: "Apri",
    desc: "Quando la pallina cade nella vaschetta, cliccala per aprirla e scoprire la frase motivazionale del giorno.",
  },
  {
    num: "03",
    title: "Colleziona",
    desc: "Nessun doppione: ogni estrazione sblocca una nuova frase fino a completare tutti i 60 slot.",
  },
] as const;

export function HowItWorksModal({ reducedMotion, onClose }: HowItWorksModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-foreground/20 p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <motion.div
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
        transition={{ duration: 0.22 }}
        className="gacha-panel relative z-10 max-h-[90dvh] w-full max-w-2xl overflow-y-auto p-6 sm:p-8"
      >
        <div className="flex items-center justify-between border-b border-border pb-4">
          <h2 id="how-it-works-title" className="text-xl font-semibold tracking-tight text-foreground">
            Come funziona
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi finestra"
            className="flex h-8 w-8 items-center justify-center border border-border bg-background text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Three steps */}
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {STEPS.map((step) => (
            <li key={step.num} className="border border-border bg-background p-4">
              <span className="font-mono text-xs text-muted-foreground">{step.num}</span>
              <h3 className="mt-1 text-base font-semibold text-foreground">{step.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{step.desc}</p>
            </li>
          ))}
        </ol>

        {/* Rarity legend */}
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
            Rarità e probabilità
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {RARITY_ORDER.map((rarity) => {
              const meta = RARITY_META[rarity];
              return (
                <div
                  key={rarity}
                  className="flex items-center justify-between gap-3 border border-border bg-background px-3 py-2.5"
                >
                  <RarityBadge rarity={rarity} />
                  <span className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                    {meta.probabilityLabel} · {meta.totalCount} frasi
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Local persistence note */}
        <p className="mt-6 border border-border bg-background px-4 py-3 font-mono text-xs text-muted-foreground">
          La collezione è salvata solo in questo browser. La nuova pallina si sblocca ogni giorno a
          mezzanotte (ora locale).
        </p>
      </motion.div>
    </div>
  );
}