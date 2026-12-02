import { Moon, Sun, Volume2, VolumeX } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";

import { formatCountdown, getSecondsUntilMidnight } from "@/gacha/draw";
import { subscribeCrossTabSync } from "@/gacha/storage";
import { useGachaStore } from "@/gacha/store";
import { RARITY_META, TOTAL_QUOTES, type Rarity } from "@/gacha/types";
import { useTheme } from "@/hooks/useTheme";
import { CollectionDrawer } from "./CollectionDrawer";
import { DevDebugPanel } from "./DevDebugPanel";
import { GachaFallback2D } from "./GachaFallback2D";
import { HowItWorksModal } from "./HowItWorksModal";
import { LoadingOverlay } from "./LoadingOverlay";
import { RevealCard } from "./RevealCard";

const LazyGachaScene = lazy(() => import("@/components/gacha3d/GachaScene"));

function detectWebGLSupport(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

class SceneErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  override render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const FLASH_BG_CLASS: Record<Rarity, string> = {
  common: "bg-rarity-common",
  rare: "bg-rarity-rare",
  epic: "bg-rarity-epic",
  legendary: "bg-rarity-legendary",
};

export function GachaApp() {
  const phase = useGachaStore((s) => s.phase);
  const collection = useGachaStore((s) => s.collection);
  const muted = useGachaStore((s) => s.muted);
  const activeQuote = useGachaStore((s) => s.activeQuote);
  const activeOpenedAt = useGachaStore((s) => s.activeOpenedAt);
  const collectionOpen = useGachaStore((s) => s.collectionOpen);
  const howItWorksOpen = useGachaStore((s) => s.howItWorksOpen);
  const storageWarning = useGachaStore((s) => s.storageWarning);

  const hydrateFromStorage = useGachaStore((s) => s.hydrateFromStorage);
  const applyExternalSync = useGachaStore((s) => s.applyExternalSync);
  const startDispense = useGachaStore((s) => s.startDispense);
  const finishDispense = useGachaStore((s) => s.finishDispense);
  const startOpening = useGachaStore((s) => s.startOpening);
  const closeRevealCard = useGachaStore((s) => s.closeRevealCard);
  const openTodayQuote = useGachaStore((s) => s.openTodayQuote);
  const toggleMute = useGachaStore((s) => s.toggleMute);
  const setCollectionOpen = useGachaStore((s) => s.setCollectionOpen);
  const setHowItWorksOpen = useGachaStore((s) => s.setHowItWorksOpen);
  const checkMidnightReset = useGachaStore((s) => s.checkMidnightReset);

  const [clientMounted, setClientMounted] = useState(false);
  const [webglAvailable, setWebglAvailable] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [countdownText, setCountdownText] = useState("00:00:00");
  const [flashRarity, setFlashRarity] = useState<Rarity | null>(null);
  const { theme, toggleTheme } = useTheme();

  const handleThemeToggle = (e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const isPointerClick = e.clientX !== 0 || e.clientY !== 0;
    const origin = isPointerClick
      ? { x: e.clientX, y: e.clientY }
      : { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    toggleTheme({ origin, reducedMotion });
  };

  // Client-only boot: storage, WebGL check, reduced-motion listener, cross-tab sync
  useEffect(() => {
    setClientMounted(true);
    setWebglAvailable(detectWebGLSupport());
    hydrateFromStorage();

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onMqChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onMqChange);

    const unsubSync = subscribeCrossTabSync((synced) => {
      applyExternalSync(synced);
    });

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>)["__game"] = {
        get state() {
          return useGachaStore.getState();
        },
      };
    }

    return () => {
      mq.removeEventListener("change", onMqChange);
      unsubSync();
    };
  }, [hydrateFromStorage, applyExternalSync]);

  // Countdown & midnight reset without page reload
  useEffect(() => {
    if (!clientMounted) return;
    const tick = () => {
      setCountdownText(formatCountdown(getSecondsUntilMidnight(new Date())));
      checkMidnightReset();
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [clientMounted, checkMidnightReset]);

  // Esc closes overlays & reveal card
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (howItWorksOpen) {
        setHowItWorksOpen(false);
      } else if (collectionOpen) {
        setCollectionOpen(false);
      } else if (phase === "revealed") {
        closeRevealCard();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [howItWorksOpen, collectionOpen, phase, setHowItWorksOpen, setCollectionOpen, closeRevealCard]);

  const statusText = useMemo(() => {
    switch (phase) {
      case "loading":
        return "Preparazione in corso...";
      case "available":
        return "La tua pallina di oggi è pronta";
      case "dispensing":
        return "Pallina in arrivo...";
      case "capsuleReady":
        return "Clicca la pallina per aprirla";
      case "opening":
        return "Apertura in corso...";
      case "revealed":
        return activeQuote
          ? `Frase scoperta (${RARITY_META[activeQuote.rarity].label}): ${activeQuote.text}`
          : "Frase rivelata";
      case "used":
        return `Hai già aperto la pallina di oggi. Prossima tra ${countdownText}`;
      case "allCollected":
        return "Collezione completa";
    }
  }, [phase, countdownText, activeQuote]);

  const renderPrimaryAction = () => {
    if (phase === "available") {
      return (
        <button type="button" onClick={startDispense} className="gacha-btn-primary">
          Gira l'ingranaggio
        </button>
      );
    }
    if (phase === "dispensing") {
      return (
        <button type="button" onClick={finishDispense} className="gacha-btn">
          Salta il percorso
        </button>
      );
    }
    if (phase === "capsuleReady") {
      return (
        <button type="button" onClick={startOpening} className="gacha-btn-primary">
          Apri la pallina
        </button>
      );
    }
    if (phase === "opening") {
      return (
        <button type="button" disabled className="gacha-btn-primary">
          Apertura in corso...
        </button>
      );
    }
    if (phase === "used") {
      return (
        <button type="button" onClick={openTodayQuote} className="gacha-btn">
          Rileggi la frase di oggi
        </button>
      );
    }
    if (phase === "allCollected") {
      return (
        <button type="button" onClick={() => setCollectionOpen(true)} className="gacha-btn-primary">
          Rileggi la collezione
        </button>
      );
    }
    return null;
  };

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-background text-foreground select-none">
      {/* Wordmark: decorative, painted under the 3D canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <span className="whitespace-nowrap font-sans text-[clamp(3.5rem,20vw,18rem)] font-bold uppercase leading-none tracking-[-0.045em] text-wordmark">
          Capsula
        </span>
      </div>

      {/* 3D Canvas (lazy-loaded client-only) or 2D fallback */}
      {clientMounted &&
        (webglAvailable ? (
          <SceneErrorBoundary fallback={<GachaFallback2D theme={theme} />}>
            <Suspense fallback={<LoadingOverlay />}>
              <LazyGachaScene reducedMotion={reducedMotion} onFlash={setFlashRarity} theme={theme} />
            </Suspense>
          </SceneErrorBoundary>
        ) : (
          <GachaFallback2D theme={theme} />
        ))}

      {/* Loading outline silhouette until first 3D frame */}
      {phase === "loading" && <LoadingOverlay />}

      {/* Rarity opening flash (disabled when prefers-reduced-motion) */}
      <AnimatePresence>
        {flashRarity && !reducedMotion && (
          <motion.div
            key="flash"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.32 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            className={`pointer-events-none fixed inset-0 z-20 ${FLASH_BG_CLASS[flashRarity]}`}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* HUD Overlay — 32px desktop grid margin (16px compact on mobile) */}
      <div className="pointer-events-none relative z-10 flex h-full w-full flex-col justify-between p-4 sm:p-8">
        {/* Top Bar */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="pointer-events-auto max-w-xs">
            <h1 className="sr-only">CAPSULA — pista delle biglie motivazionali</h1>
            <p className="text-xs leading-snug text-muted-foreground sm:text-sm">
              Una frase motivazionale al giorno collezionabile.
            </p>
          </div>

          <nav
            aria-label="Controlli principali"
            className="pointer-events-auto flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              onClick={() => setCollectionOpen(true)}
              className="gacha-btn"
            >
              Collezione completa ({collection.length}/{TOTAL_QUOTES})
            </button>
            <button
              type="button"
              onClick={() => setHowItWorksOpen(true)}
              className="gacha-btn"
            >
              funzionamento
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? "Attiva audio" : "Disattiva audio"}
              aria-pressed={!muted}
              className="gacha-btn"
              title={muted ? "Audio disattivato" : "Audio attivo"}
            >

              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">audio {muted ? "Off" : "On"}</span>
            </button>
          </nav>
        </header>

        {/* Storage warning banner if needed */}
        {storageWarning && (
          <div
            role="alert"
            className="pointer-events-auto mx-auto max-w-md border border-border bg-surface px-4 py-2 text-center font-mono text-xs text-foreground"
          >
            {storageWarning}
          </div>
        )}

        {/* Bottom-Center Status + Countdown + Accessible Primary Action */}
        <footer className="pointer-events-auto mx-auto flex w-full max-w-lg flex-col items-center gap-3 text-center">
          <div className="gacha-status flex-wrap gap-x-4 gap-y-1">
            <span>
              {phase === "used"
                ? `Hai già aperto la pallina di oggi. Prossima tra ${countdownText}`
                : phase === "revealed"
                  ? "Frase del giorno scoperta"
                  : statusText}
            </span>
            {phase !== "used" && phase !== "allCollected" && (
              <span
                className="border-l border-border pl-4 text-muted-foreground"
                aria-label={`Tempo al rinnovo giornaliero: ${countdownText}`}
              >
                {countdownText}
              </span>
            )}
          </div>

          <div className="flex items-center justify-center gap-2">{renderPrimaryAction()}</div>
        </footer>
      </div>

      {/* Bottom-Right Theme Switcher */}
      <button
        type="button"
        onClick={handleThemeToggle}
        aria-label={theme === "dark" ? "Attiva tema chiaro" : "Attiva tema scuro"}
        aria-pressed={theme === "dark"}
        title={theme === "dark" ? "Attiva tema chiaro" : "Attiva tema scuro"}
        className="gacha-btn fixed right-4 bottom-4 z-20 sm:right-8 sm:bottom-8"
      >
        {theme === "dark" ? (
          <Sun className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">{theme === "dark" ? "Chiaro" : "Scuro"}</span>
      </button>

      {/* Screen-reader live region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {statusText}
      </div>

      {/* Reveal Card */}
      <AnimatePresence>
        {phase === "revealed" && activeQuote && (
          <RevealCard
            quote={activeQuote}
            openedAt={activeOpenedAt ?? new Date().toISOString()}
            reducedMotion={reducedMotion}
            onClose={closeRevealCard}
          />
        )}
      </AnimatePresence>

      {/* Collection Side Panel */}
      <AnimatePresence>
        {collectionOpen && (
          <CollectionDrawer
            reducedMotion={reducedMotion}
            onClose={() => setCollectionOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* How It Works Overlay */}
      <AnimatePresence>
        {howItWorksOpen && (
          <HowItWorksModal
            reducedMotion={reducedMotion}
            onClose={() => setHowItWorksOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Dev-only debug panel (tree-shaken in production builds) */}
      {import.meta.env.DEV && <DevDebugPanel />}
    </main>
  );
}