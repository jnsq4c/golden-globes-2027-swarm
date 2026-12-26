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

## Architecture & Exact Cost / Run (v1.1.0)

Built on our reusable v2 Swarm Simulation blueprint ([`.agents/skills/scaffold-swarm-sim/SKILL.md`](.agents/skills/scaffold-swarm-sim/SKILL.md)):

| Workload | Model | Tokens (In / Out) | Est. Cost |
|---|---|---:|---:|
| Public Visitor Default (`REPLAY $0`) | Pre-baked v1.1 JSON seeds | 0 / 0 (cached) | **$0.0000** |
| v1.1 Pre-Baked Replay Generation (4 scenarios × 4 rounds) | `gemini-3.5-flash` → `gemini-3-flash-preview` → `gemini-3.5-flash-lite` | 76,031 / 47,737 | **$0.0296** |
| v1.1 N=20 De-Biased Monte Carlo Sweep (`public/data/sweep_v1_1.json`) | `gemini-3.5-flash-lite` | 92,444 / 60,099 | **$0.0250** (`$0.00125/run`) |
| Single Live 4-Round Run (`LIVE API` toggle) | `gemini-3.5-flash-lite` | ~19,000 / ~12,500 | **~$0.0052/run** |

### v1.0 → v1.1 Calibration Leap vs. Kalshi (Zero Market Odds in Prompts)
Adding the **v1.1 Discourse, Politics & Backlash Layer** cut overall Brier distance to Kalshi by **47.8%** (`0.0138 → 0.0072`) and reduced MAE across all 42 nominees (`7.63pp → 6.20pp`), improving 6 of 7 categories (Picture Drama MAE `11.17pp → 5.83pp`, Picture M/C MAE `12.00pp → 8.33pp`).

### Encoded Ballot Constraints & v1.1 Discourse Layer
1. **v1.0 Hard Ballot Mechanics (`docs/RESEARCH_CONTEXT.md`)**: Single-choice plurality vote-splitting (`strategic_consolidation_rate`), correlated electorate + regional bloc shocks, sequential 7-category spread-the-wealth parking, Bernoulli holiday screener gates + A24 FYC split, and strict Jan 2 KPMG lock.
2. **v1.1 Discourse, Politics & Backlash Layer (`enableDiscourseLayer`)**:
   - **Bimodal Political Polarization**: Separate `passion` vs. `alienation` modifiers (*Wild Horse Nine* "CIA tourism" skepticism on 1973 Chile, *La bola negra* 159-min maximalist melodrama fatigue vs. queer/Iberian solidarity, *The Odyssey* culture-war boomerang floor).
   - **Theatrical Savior vs. Streaming Proxy War**: Ideological pro-IMAX bonus (*The Odyssey*, *Project Hail Mary*) vs. Netflix Best-Picture penalty in `BLOC_02`/`BLOC_03`/`BLOC_05`.
   - **Queer Cinema Wave Covariance**: Shared ballot-level latent factor linking *La bola negra*, Andrew Scott (*Elsinore*), *Club Kid*, and Hannah Einbinder.
   - **Institutional Anti-Stunt Cynicism**: Post-lawsuit HFPA-vs.-Penske friction capping Tom Cruise (*Digger*) and Anthony Ippolito (*I Play Rocky*) stunts.
   - **Interactive Dec 26–Jan 1 News Shock Control**: Inject `CRUISE_CONFIRMS`, `CHILE_OPED_BACKLASH`, `THEATRICAL_MANIFESTO`, or `MELODRAMA_PILEON` before Round 3 directly in the control bar.
3. **Strict Information Asymmetry**: Observer-only `privateSecretBallot` confessions are programmatically verified in [`scripts/validate-replays.mjs`](scripts/validate-replays.mjs) to never leak into peer deliberation prompts.

## Scripts

- `npm run dev` — Launch 16:9 interactive Vite UI (opens directly into live motion)
- `npm run dev:server` — Start Cloud Run-ready `server.mjs` (`/api/live-sim` on `gemini-3.5-flash-lite`)
- `npm run validate-replays` — Run strict schema + information-asymmetry audit across all 4 replays
- `npm run generate-replays` — Re-bake all 4 frontier replay seeds into `data/replays/`
- `npm run sweep` — Run N=20 de-biased Monte Carlo sweep into `benchmarks/sweep-results.json`
- `npm run build` — Type-check (`tsc`) and build production bundle (`dist/`)
