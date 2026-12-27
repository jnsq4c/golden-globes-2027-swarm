---
name: sim-realism-auditor
description: Defines how the 6-agent post-run validation swarm audits golden-globes-2027-swarm sweeps and replays across Integrity/Zero-Leak, Factual/Causal Hallucination, Non-Gamification, Real-World Calibration vs. Justified Contrarian Edges, and Entropy/Experimentation Health.
---

# Sim Realism Auditor (`sim-realism-auditor`)

Use this skill whenever running or interpreting `npm run audit:swarm` (`scripts/run-validation-swarm.mjs`) against a Monte Carlo sweep (`public/data/sweep_*.json`) and pre-baked replays (`data/replays/*.json`).

## Firewall Rule (Non-Negotiable)
- `benchmarks/globes-2027-ground-truth.json` is a **strictly post-run evaluation oracle**.
- **NEVER** import, read, or reference `benchmarks/` inside `shared/`, `src/`, or `scripts/run-sweep.mjs`.
- Stage A of `scripts/run-validation-swarm.mjs` enforces this programmatically on every run.

## The 5 Audit Dimensions & 6 Specialized Agents

| # | Dimension | Responsible Agent(s) | Core Pass Criteria |
|---|---|---|---|
| 1 | **Integrity & Zero-Leak** | Stage A + `verifier_agent` | Zero Kalshi/Polymarket/Gold Derby leakage into prompts; zero `privateSecretBallot` leakage into `publicBuzz` or subsequent prompts; zero `benchmarks/` imports in sim code; strict Jan 2, 2027 5:00 PM PST causal cutoff; prose-vs.-code sign alignment across all 9 blocs (e.g., `BLOC_03` rejecting Tom Cruise stunts in both text and utility). |
| 2 | **Factual & Causal Hallucination** | `hallucination_auditor_agent` | Sampled `publicBuzz` and `privateSecretBallot` quotes accurately reflect distributors, nomination counts, festival pedigrees, and ONLY pre-Jan 2, 2027 precursor wins from `benchmarks/globes-2027-ground-truth.json`. Zero fabricated wins or post-Jan 2 leaks (Critics' Choice Jan 3 winners, Golden Eve Jan 5 broadcast, Astra Jan 6, EFA Jan 16). |
| 3 | **Non-Gamification** | `anti_gamification_agent` | Latest `git diff` and utility formulas express generalizable real-world voting mechanics (not single-contender arbitrary scalar tweaks tuned to match Kalshi, nor outcome hints in neutral prompts). |
| 4 | **Real-World Calibration vs. Justified Contrarian Edges** | Stage A + `real_world_comparator_agent` | Compares win distributions against Kalshi/Polymarket and 2024–2026 post-HFPA base rates. Explicitly separates **Broken Sim Artifacts** (e.g., a film winning Best Picture without Director or Screenplay) from **Justified Contrarian Edges** (e.g., Jeon Do-yeon's unmatched precursor sweep + Hüller Supporting cannibalization + Francophone split). Verified Justified Contrarian Edges are **exempt** from Brier calibration penalties. |
| 5 | **Entropy & Experimentation Health** | Stage A + `entropy_experiment_agent` | Checks per-category Shannon Entropy (`H`), cross-seed variance, tail-collapse rate (flags toss-up races collapsing to `>=95%` or `<=5%` unexpectedly), and quote diversity (unique n-gram ratio). Proposes **1 bold mechanistic experimental hypothesis** to test without overfitting to Kalshi. |
| 6 | **Synthesis & Actionable Patches** | `improvement_architect_agent` | Synthesizes Agents 1–5 into 1–3 concrete, mechanistic, non-gamified patches with expected directional impact, affected files, and risk level. |

## Composite Fitness Score (0–100)
- **25% Integrity & Zero-Hallucination**: Hard fail → `0` total fitness if any market leak, causal leak, `benchmarks/` import, or gamification violation triggers.
- **35% Structural & Real-World Calibration**: Rewards eliminating broken sim artifacts and tracking consensus locks while **exempting** auditor-verified Justified Contrarian Edges from Brier penalties.
- **20% Entropy & Tail-Risk Health**: Penalizes `100%/0%` Law-of-Large-Numbers mode collapse on contested races and repetitive/templated LLM quotes.
- **20% Prose-to-Mechanics Coherence**: Rewards private ballot confessions that genuinely explain the quantitative utility deltas and cross-category vote shifts.

## Output Artifact
Every run writes a structured JSON audit report to `benchmarks/audit-report-latest.json` and prints a concise console scorecard with exact token count and USD cost.
