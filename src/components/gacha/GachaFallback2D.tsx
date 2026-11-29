import { useEffect } from "react";

import { gachaAudio } from "@/gacha/audio";
import { useGachaStore } from "@/gacha/store";
import { RARITY_META } from "@/gacha/types";

export interface GachaFallback2DProps {
  theme?: "light" | "dark";
}

export function GachaFallback2D({ theme = "light" }: GachaFallback2DProps) {
  const phase = useGachaStore((s) => s.phase);
  const activeQuote = useGachaStore((s) => s.activeQuote);
  const markSceneReady = useGachaStore((s) => s.markSceneReady);
  const startDispense = useGachaStore((s) => s.startDispense);
  const finishDispense = useGachaStore((s) => s.finishDispense);
  const startOpening = useGachaStore((s) => s.startOpening);
  const finishOpening = useGachaStore((s) => s.finishOpening);

  useEffect(() => {
    markSceneReady();
  }, [markSceneReady]);

  // Drive deterministic 2D fallback timers for dispensing & opening
  useEffect(() => {
    if (phase === "dispensing") {
      gachaAudio.playKnobClick(0);
      const t1 = window.setTimeout(() => gachaAudio.playKnobClick(2), 320);
      const t2 = window.setTimeout(() => gachaAudio.playBounce(0), 900);
      const t3 = window.setTimeout(() => finishDispense(), 1200);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        window.clearTimeout(t3);
      };
    }
    if (phase === "opening") {
      gachaAudio.playPop();
      const t = window.setTimeout(() => finishOpening(), 700);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [phase, finishDispense, finishOpening]);

  const knobEnabled = phase === "available";
  const capsuleColor = activeQuote ? RARITY_META[activeQuote.rarity].hex : "#E8E6E1";
  const isDark = theme === "dark";
  const cBody = isDark ? "#1E2433" : "#FAF8F4";
  const cAccent = isDark ? "#272F42" : "#ECEAE4";
  const cRecess = isDark ? "#0B0E17" : "#1E1E1D";
  const cLine = isDark ? "#64748B" : "#141414";

  return (
    <div
      className="fixed inset-0 flex flex-col items-center justify-center px-4"
      data-scene-ready="true"
    >
      <p className="mb-4 border border-border bg-surface px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        Modalità 2D attiva (WebGL non disponibile)
      </p>

      <svg
        width="240"
        height="340"
        viewBox="0 0 240 340"
        fill="none"
        role="img"
        aria-label="Macchinetta Gacha 2D"
        className="text-foreground"
      >
        {/* Top lid */}
        <rect x="16" y="16" width="208" height="18" fill={cAccent} stroke={cLine} strokeWidth="1.5" />
        {/* Dome */}
        <rect x="30" y="34" width="180" height="136" fill={cBody} stroke={cLine} strokeWidth="1.5" />
        {/* Decorative capsules inside dome */}
        <circle cx="76" cy="144" r="18" fill="#E8E6E1" stroke={cLine} strokeWidth="1.25" />
        <circle cx="112" cy="146" r="18" fill="#2F6BFF" stroke={cLine} strokeWidth="1.25" />
        <circle cx="150" cy="143" r="18" fill="#8B3DFF" stroke={cLine} strokeWidth="1.25" />
        <circle cx="96" cy="116" r="18" fill="#D4A017" stroke={cLine} strokeWidth="1.25" />
        <circle cx="134" cy="114" r="18" fill="#E8E6E1" stroke={cLine} strokeWidth="1.25" />
        {/* Body */}
        <rect x="20" y="170" width="200" height="148" fill={cBody} stroke={cLine} strokeWidth="1.5" />
        {/* Coin plate */}
        <rect x="168" y="196" width="30" height="40" fill={cAccent} stroke={cLine} strokeWidth="1.25" />
        <rect x="181" y="206" width="4" height="18" fill={cLine} />
        {/* Interactive Knob */}
        <g
          role="button"
          tabIndex={knobEnabled ? 0 : -1}
          aria-label="Gira la manopola"
          onClick={() => knobEnabled && startDispense()}
          onKeyDown={(e) => {
            if (knobEnabled && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              startDispense();
            }
          }}
          className={knobEnabled ? "cursor-pointer" : "opacity-50"}
        >
          <circle cx="112" cy="222" r="28" fill={cAccent} stroke={cLine} strokeWidth="1.5" />
          <rect
            x="92"
            y="216"
            width="40"
            height="12"
            fill={cBody}
            stroke={cLine}
            strokeWidth="1.5"
            transform={phase === "dispensing" ? "rotate(90 112 222)" : undefined}
          />
        </g>
        {/* Chute & Tray */}
        <rect x="78" y="266" width="84" height="44" fill={cRecess} stroke={cLine} strokeWidth="1.5" />
        <rect x="66" y="308" width="108" height="16" fill={cAccent} stroke={cLine} strokeWidth="1.5" />
        {/* Ready capsule in tray */}
        {(phase === "capsuleReady" || phase === "opening") && (
          <g
            role="button"
            tabIndex={0}
            aria-label="Clicca la pallina per aprirla"
            onClick={startOpening}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                startOpening();
              }
            }}
            className="cursor-pointer"
          >
            <circle cx="120" cy="292" r="18" fill={capsuleColor} stroke={cLine} strokeWidth="1.5" />
            <line x1="102" y1="292" x2="138" y2="292" stroke={cLine} strokeWidth="1.5" />
          </g>
        )}
      </svg>
    </div>
  );
}