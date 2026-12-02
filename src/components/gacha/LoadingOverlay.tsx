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
      {/* Minimal linear outline silhouette of the marble run */}
      <svg
        width="176"
        height="176"
        viewBox="0 0 176 176"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        aria-hidden="true"
        className="text-foreground"
      >
        <rect x="24" y="12" width="56" height="34" />
        <circle cx="40" cy="36" r="8" />
        <circle cx="58" cy="36" r="8" />
        <circle cx="50" cy="22" r="8" />
        <path d="M12 46h80M18 46v112M86 46v112M8 158h88v10H8z" />
        <path d="M24 62c50 4 56 18 6 26 46 4 52 18 4 28 30 2 44 12 36 26" />
        <circle cx="62" cy="142" r="12" />
        <path d="M74 142c16-6 20 14 36 8s16 6 26 6" />
        <path d="M134 150h34c-2 14-10 18-17 18s-15-4-17-18z" />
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