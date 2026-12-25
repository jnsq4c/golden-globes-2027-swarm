# 84th Golden Globes (2027) — Multi-Agent Voter Swarm vs. Kalshi & Polymarket

A 16:9 interactive multi-agent Monte Carlo voter swarm simulating 200 international entertainment journalists across 9 post-HFPA regional blocs to predict all 7 core film races (42 nominees) of the 84th Annual Golden Globe Awards (Jan 10, 2027) and uncover contrarian edges against Kalshi and Polymarket.

> **[16:9 Demo Video / GIF Placeholder — 1920×1080 Frame-1 Recording]**
> Drop your `docs/demo-16x9.gif` or X screen capture here.

## Quickstart (3 Steps)

```bash
git clone https://github.com/jnsq4c/golden-globes-2027-swarm.git
cd golden-globes-2027-swarm
npm install && npm run dev
```

Opens immediately on **Frame 1** in **$0.00 Replay Mode** (powered by 4 pre-baked frontier Gemini seeds). To enable real-time **LIVE API** runs in the corner HUD, copy `.env.example` to `.env`, set `GEMINI_API_KEY`, and run `npm run dev:server` alongside `npm run dev`.

## Architecture & Exact Cost / Run

Built on our reusable v2 Swarm Simulation blueprint ([`.agents/skills/scaffold-swarm-sim/SKILL.md`](.agents/skills/scaffold-swarm-sim/SKILL.md)):

| Workload | Model | Tokens (In / Out) | Est. Cost |
|---|---|---:|---:|
| Public Visitor Default (`REPLAY $0`) | Pre-baked `gemini-3.5-flash` + `gemini-3-flash-preview` | 0 / 0 (cached) | **$0.0000** |
| Pre-Baked Replay Generation (4 scenarios × 4 rounds) | `gemini-3.5-flash` (`gemini-3-flash-preview` quota fallback) | 71,633 / 55,165 | **$0.1594** |
| N=20 De-Biased Monte Carlo Sweep (`scripts/run-sweep.mjs`) | `gemini-3.5-flash-lite` | 86,404 / 62,608 | **$0.0253** (`$0.00126/run`) |
| Single Live 4-Round Run (`LIVE API` toggle) | `gemini-3.5-flash-lite` | ~17,300 / ~12,500 | **~$0.0050/run** |

### Encoded Real-World Ballot Constraints (`docs/RESEARCH_CONTEXT.md`)
1. **Plurality Vote-Splitting & Strategic Consolidation**: Explicit `strategic_consolidation_rate` governing 4-way non-English Drama splitting (*La bola negra*, *Possible Love*, *All of a Sudden*, *Fjord*) and Francophone Actress splitting (*Efira* vs. *Seydoux*).
2. **Correlated Electorate & Regional Bloc Shocks**: Shared linguistic/regional Gaussian latent waves across 9 international press blocs so tail risk does not collapse under independent draws.
3. **Joint-Ballot "Spread the Wealth"**: Sequential 7-category evaluation modeling Nolan Director → Drama counter-pressure, double-nominee cannibalization (*Sandra Hüller*, *Olivia Wilde*), and Malkovich/Moore → *The Invite* substitution.
4. **Bernoulli Screener Completion Gates & A24 FYC Split**: Tier 1–3 holiday viewing probabilities plus A24's divided FYC bandwidth (*The Invite* vs. *The Debut*).
5. **Strict Information Asymmetry & Jan 2 KPMG Lock**: Observer-only `privateSecretBallot` confessions are programmatically verified in [`scripts/validate-replays.mjs`](scripts/validate-replays.mjs) to never leak into peer deliberation prompts, and zero Kalshi/Polymarket odds or post-Jan 2 winners enter voter prompts.

## Scripts

- `npm run dev` — Launch 16:9 interactive Vite UI (opens directly into live motion)
- `npm run dev:server` — Start Cloud Run-ready `server.mjs` (`/api/live-sim` on `gemini-3.5-flash-lite`)
- `npm run validate-replays` — Run strict schema + information-asymmetry audit across all 4 replays
- `npm run generate-replays` — Re-bake all 4 frontier replay seeds into `data/replays/`
- `npm run sweep` — Run N=20 de-biased Monte Carlo sweep into `benchmarks/sweep-results.json`
- `npm run build` — Type-check (`tsc`) and build production bundle (`dist/`)
