# GEMINI.md — Workspace Engineering Rules

## Theme & Presentation
- **Theme**: Visual, runnable AI builds designed for high-signal interactive exploration and 16:9 horizontal (`1920x1080`) X screen recording.
- **Frame 1 Rule**: Every app opens directly into active motion and interactive state on Frame 1 — no landing page, splash screen, marketing hero, or login wall.
- **Desktop Scroll & Viewport Resilience**: Never hard-lock desktop `html/body/#root` or `<main>` to `h-screen overflow-hidden`. Keep desktop pages vertically scrollable (`min-h-screen`, sticky top toolbar, explicit `min-h` on stacked tables/feeds alongside internal block scrolling) and verify layouts at both standard laptop height (`1440x820`) and `1920x1080`.

## Mandatory Live HUD
- Always render a clean, unobtrusive corner HUD showing:
  1. Active model name (e.g., `gemini-3.5-flash-lite` or pre-baked frontier replay model)
  2. Agent / voter count
  3. Current simulation round / phase
  4. Estimated API cost in USD (`$0.0000` in Replay mode, live running cost in Live API mode)
  5. Clickable `REPLAY $0 / LIVE API` toggle pill

## Proven Swarm Stack
- **Frontend**: Vite + React + TypeScript + Tailwind CSS v4 + HTML5 Canvas
- **Backend / Runtime**: Node.js (`server.mjs`) ready for Cloud Run
- **LLM SDK & Default Live Model**: `@google/genai` with `gemini-3.5-flash-lite` as the live default (`<$1.00/run`)

## Cloud Run Deploy Rule
- When deploying Node/Vite apps to Cloud Run with `--no-build`, **ALWAYS** anchor `/src/` as `/src/` in `.gcloudignore` — **never** use unanchored `src/` — so `node_modules/google-auth-library/build/src/` is never stripped.
