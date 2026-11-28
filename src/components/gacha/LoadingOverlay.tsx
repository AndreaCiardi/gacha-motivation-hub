import { useEffect, useState } from "react";

export function LoadingOverlay() {
  const [progress, setProgress] = useState(18);

  useEffect(() => {
    const id = window.setInterval(() => {
      setProgress((prev) => (prev < 92 ? prev + 14 : prev));
    }, 120);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-background"
      role="status"
      aria-label="Caricamento macchinetta 3D"
    >
      {/* Minimal linear outline silhouette of the gacha machine */}
      <svg
        width="120"
        height="176"
        viewBox="0 0 120 176"
        fill="none"
        aria-hidden="true"
        className="text-foreground"
      >
        <rect x="8" y="8" width="104" height="10" stroke="currentColor" strokeWidth="1.25" />
        <rect x="16" y="18" width="88" height="72" stroke="currentColor" strokeWidth="1.25" />
        <circle cx="42" cy="72" r="10" stroke="currentColor" strokeWidth="1" />
        <circle cx="62" cy="74" r="10" stroke="currentColor" strokeWidth="1" />
        <circle cx="80" cy="71" r="10" stroke="currentColor" strokeWidth="1" />
        <circle cx="52" cy="56" r="10" stroke="currentColor" strokeWidth="1" />
        <circle cx="72" cy="55" r="10" stroke="currentColor" strokeWidth="1" />
        <rect x="10" y="90" width="100" height="78" stroke="currentColor" strokeWidth="1.25" />
        <circle cx="54" cy="118" r="13" stroke="currentColor" strokeWidth="1.25" />
        <line x1="44" y1="118" x2="64" y2="118" stroke="currentColor" strokeWidth="1.25" />
        <rect x="82" y="106" width="16" height="22" stroke="currentColor" strokeWidth="1" />
        <rect x="40" y="142" width="40" height="20" stroke="currentColor" strokeWidth="1.25" />
      </svg>

      <div className="mt-6 w-48">
        <div className="h-1.5 w-full border border-border bg-surface">
          <div
            className="h-full bg-primary transition-[width] duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2 text-center font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
          Preparazione scena...
        </p>
      </div>
    </div>
  );
}