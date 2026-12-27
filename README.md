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

## Architecture & Exact Cost / Run (v1.2.0)

Built on our reusable v2 Swarm Simulation blueprint ([`.agents/skills/scaffold-swarm-sim/SKILL.md`](.agents/skills/scaffold-swarm-sim/SKILL.md)):

| Workload | Model | Tokens (In / Out) | Est. Cost |
|---|---|---:|---:|
| Public Visitor Default (`REPLAY $0`) | Pre-baked v1.2 JSON seeds | 0 / 0 (cached) | **$0.0000** |
| v1.2 Pre-Baked Replay Generation (4 scenarios × 4 rounds) | `gemini-3.5-flash` → `gemini-3-flash-preview` → `gemini-3.5-flash-lite` | 77,538 / 49,995 | **$0.0524** |
| v1.2 N=100 De-Biased Monte Carlo Sweep (`public/data/sweep_v1_2_n100.json`) | `gemini-3.5-flash-lite` | 470,159 / 279,270 | **$0.1190** (`$0.00119/run`) |
| Single Live 4-Round Run (`LIVE API` toggle) | `gemini-3.5-flash-lite` | ~19,000 / ~12,500 | **~$0.0052/run** |

### v1.0 → v1.1 → v1.2 (N=100) Calibration Progression vs. Kalshi (Zero Market Odds in Prompts)
- **v1.0 (N=20, Mechanics-Only)**: Overall MAE **7.63pp** · Brier **0.0138**
- **v1.1 (N=20, +Discourse Layer)**: Overall MAE **6.20pp** · Brier **0.0072** (-47.8% Brier vs. v1.0)
- **v1.2 (N=100, Calibration Polish)**: Overall MAE **5.01pp** · Brier **0.0046** (**-66.7%** Brier vs. v1.0, **-36.1%** vs. v1.1)

### Encoded Ballot Constraints, v1.1 Discourse Layer & v1.2 Calibration Polish
1. **v1.0 Hard Ballot Mechanics (`docs/RESEARCH_CONTEXT.md`)**: Single-choice plurality vote-splitting (`strategic_consolidation_rate`), correlated electorate + regional bloc shocks, sequential 7-category spread-the-wealth parking, Bernoulli holiday screener gates + A24 FYC split, and strict Jan 2 KPMG lock.
2. **v1.1 + v1.2 Orthogonalized & Saturated Discourse Layer (`enableDiscourseLayer`)**:
   - **Orthogonal `formatAxis` (±0.35 cap) & `tanh` Saturation**: Collapses `theatrical_savior_bonus` and `melodrama_fatigue` into a single `±0.35`-capped axis per voter and passes summed discourse deltas through `0.8 * Math.tanh(raw / 0.8)` so stacked narratives never collapse plurality tails.
   - **Structural Branch-Snub Ceiling (`-0.45`)**: Applies `no_director_no_screenplay_penalty = -0.45` in both Best Picture categories to nominees missing both Director and Screenplay (*Project Hail Mary*, *Obsession*, *I Play Rocky*, *Fjord*, *Club Kid*).
   - **Zero-Mean Queer Cinema Wave Covariance**: Preserves positive cross-category correlation across *La bola negra*, Ambrossi & Calvo, Andrew Scott, *Club Kid*, and Hannah Einbinder with `E[delta] = 0.0` across seeds.
   - **Institutional Anti-Stunt Cynicism (`BLOC_03` & `BLOC_02`)**: Aligns Legacy HFPA persona prose and utility sign against Tom Cruise's 2021 trophy-return protest and Penske corporate ratings stunts.
   - **Interactive Dec 26–Jan 1 News Shock Control**: Inject `CRUISE_CONFIRMS`, `CHILE_OPED_BACKLASH`, `THEATRICAL_MANIFESTO`, or `MELODRAMA_PILEON` before Round 3 directly in the control bar.
3. **Strict Information Asymmetry**: Observer-only `privateSecretBallot` confessions are programmatically verified in [`scripts/validate-replays.mjs`](scripts/validate-replays.mjs) to never leak into peer deliberation prompts.

## Scripts

- `npm run dev` — Launch 16:9 interactive Vite UI (opens directly into live motion)
- `npm run dev:server` — Start Cloud Run-ready `server.mjs` (`/api/live-sim` on `gemini-3.5-flash-lite`)
- `npm run validate-replays` — Run strict schema + information-asymmetry audit across all 4 replays
- `npm run generate-replays` — Re-bake all 4 frontier replay seeds into `data/replays/`
- `npm run sweep` — Run N=100 de-biased Monte Carlo sweep into `public/data/sweep_v1_2_n100.json`
- `npm run build` — Type-check (`tsc`) and build production bundle (`dist/`)
