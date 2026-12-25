---
name: ship-2hr-demo
description: Audits and packages a simulation for an X demo and GitHub release.
---

# Ship 2-Hour Demo Checklist

Run this 4-step pre-flight audit before publishing an X screen recording or cutting a GitHub release:

## 1. 16:9 Frame-1 & HUD Audit
- Verify clean rendering at `1920x1080` (16:9 horizontal) with zero overflow clipping or overlapping labels.
- Confirm **Frame 1 Rule**: live canvas motion and interactive controls are active immediately on page load (no landing page, splash modal, or login wall).
- Confirm visible corner HUD displaying: active model name, agent/voter count, current round/phase, estimated USD cost, and clickable `REPLAY $0 / LIVE API` toggle pill.

## 2. Secret & Cleanliness Check
- Verify `.env` and any hardcoded API keys/tokens are absent from `git status` and tracked files.
- Verify `.env.example` (`GEMINI_API_KEY=`) is present.
- Verify `.gcloudignore` anchors `/src/` as `/src/` (never unanchored `src/`) for safe Cloud Run `--no-build` deploys.
- Run `node scripts/validate-replays.mjs` and `tsc && vite build` with zero errors.

## 3. Tight `README.md`
- 1-sentence hook explaining what the simulation models and proves.
- 16:9 demo GIF/video placeholder ready for X/GitHub media drop.
- 3-step quickstart (`git clone`, `npm install`, `npm run dev`).
- Exact model names and measured USD cost per run (Replay `$0.00` vs. Live API & N=20 sweep).

## 4. Gemini Handoff Summary (5-Line Ship Log)
Output a crisp 5-line Ship Log for every release:
1. **Tag & Name**: Release tag + project title
2. **Stack & Model**: Frontend/backend stack + exact Gemini model IDs
3. **Est. Cost / Run**: Exact replay generation cost, N=20 sweep cost, and per-live-run cost
4. **Core Finding / What It Proved**: Concrete benchmark numbers (`Swarm % vs. Kalshi % vs. Polymarket %` + top contrarian edges)
5. **Key Technical Takeaway / Bug Found**: Most actionable engineering lesson discovered during build/verification
