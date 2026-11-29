<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project Architecture Rules

- **Client-only app.** No Lovable Cloud, backend, auth, or external APIs; all state persists under `localStorage` key `"gacha.v1"` with cross-tab synchronization.
- **Pure simulation modules.** Quote data (`src/gacha/quotes.ts`), extraction & date logic (`src/gacha/draw.ts`), persistence (`src/gacha/storage.ts`), Web Audio synthesis (`src/gacha/audio.ts`), and Zustand state machine (`src/gacha/store.ts`) contain zero Three.js or React view coupling.
- **Isolated 3D machine component.** `<GachaMachine />` (`src/components/gacha3d/GachaMachine.tsx`) preserves named groups (`Body`, `Dome`, `Top`, `Knob`, `CoinPlate`, `Chute`, `Flap`, `Tray`, `Capsules`) so it can later be swapped for `/models/gacha.glb`.
- **Lazy client-only 3D canvas.** `GachaScene` is lazy-loaded only after client mount with a 2D SVG fallback (`GachaFallback2D`) when WebGL is unavailable, and exposes `window.__game` only under `import.meta.env.DEV`.
- **Shared navigation panel bounds.** Collection and instructions use the `gacha-side-panel` CSS utility without a full-screen backdrop so both occupy the same area and leave desktop controls and the machine unobstructed.
