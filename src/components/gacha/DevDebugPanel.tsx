import { useState } from "react";

import { useGachaStore } from "@/gacha/store";
import { RARITY_ORDER, type Rarity } from "@/gacha/types";

export function DevDebugPanel() {
  if (!import.meta.env.DEV) return null;

  return <DevDebugPanelInner />;
}

function DevDebugPanelInner() {
  const [open, setOpen] = useState(false);
  const phase = useGachaStore((s) => s.phase);
  const forcedRarity = useGachaStore((s) => s.forcedRarity);
  const dayOffset = useGachaStore((s) => s.dayOffset);
  const devResetData = useGachaStore((s) => s.devResetData);
  const devSetForcedRarity = useGachaStore((s) => s.devSetForcedRarity);
  const devSimulateNextDay = useGachaStore((s) => s.devSimulateNextDay);
  const devFillAlmostAll = useGachaStore((s) => s.devFillAlmostAll);

  return (
    <div className="fixed top-4 right-4 z-50 font-mono text-[11px] sm:top-auto sm:right-auto sm:bottom-4 sm:left-4">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="border border-border bg-surface px-2.5 py-1 uppercase tracking-wider text-foreground hover:bg-primary hover:text-primary-foreground"
        >
          DEV · {phase}
        </button>
      ) : (
        <div className="gacha-panel w-64 p-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="font-semibold uppercase tracking-wider">Debug (DEV)</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-1 text-muted-foreground hover:text-foreground"
            >
              [×]
            </button>
          </div>
          <div className="mt-2 space-y-2">
            <div className="text-muted-foreground">
              Stato: <strong className="text-foreground">{phase}</strong> · +g:{dayOffset}
            </div>
            <div>
              <label htmlFor="dev-rarity" className="block text-[10px] uppercase text-muted-foreground">
                Forza rarità
              </label>
              <select
                id="dev-rarity"
                value={forcedRarity ?? ""}
                onChange={(e) => {
                  const val = e.target.value;
                  devSetForcedRarity(val === "" ? null : (val as Rarity));
                }}
                className="mt-1 w-full border border-border bg-background px-2 py-1 text-xs text-foreground"
              >
                <option value="">Casuale (60/25/12/3)</option>
                {RARITY_ORDER.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={devSimulateNextDay}
                className="border border-border bg-background px-2 py-1 text-[10px] uppercase hover:bg-primary hover:text-primary-foreground"
              >
                +1 Giorno
              </button>
              <button
                type="button"
                onClick={devResetData}
                className="border border-border bg-background px-2 py-1 text-[10px] uppercase hover:bg-primary hover:text-primary-foreground"
              >
                Azzera dati
              </button>
            </div>
            <button
              type="button"
              onClick={devFillAlmostAll}
              className="w-full border border-border bg-background px-2 py-1 text-[10px] uppercase hover:bg-primary hover:text-primary-foreground"
            >
              Riempi 59/60 (test fine)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}