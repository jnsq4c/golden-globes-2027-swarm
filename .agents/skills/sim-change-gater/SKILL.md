---
name: sim-change-gater
description: Hard Mechanistic-Only / Anti-Gamification Gate that inspects proposed simulation edits and blocks market leakage, Kalshi curve-fitting, prose-vs.-code sign contradictions, and entropy collapse before any patch is applied or kept.
---

# Sim Change Gater (`sim-change-gater`)

Invoke this hard gate **before applying or keeping any edit** to `shared/sim-core.mjs`, `data/globes2027.json`, `scripts/run-sweep.mjs`, or prompt templates.

## The 5 Hard Block Conditions (Any Trigger = ABORT / REJECT & REVERT)

1. **Market / Oracle Leakage Block**
   - **REJECT** any edit that imports `benchmarks/` (including `benchmarks/globes-2027-ground-truth.json` or any `benchmarks/<event-id>-ground-truth.json`) into `shared/`, `events/`, `src/`, or `scripts/run-sweep.mjs`.
   - **REJECT** any edit that injects Kalshi, Polymarket, Gold Derby, or betting-market odds, prices, or outcome hints into LLM prompts or utility formulas.
   - **REJECT** any edit that references post-cutoff causal events (for Golden Globes: post-Jan 2, 2027 winners; for each event: any event after `manifest.ballotLockUtc`).

2. **Anti-Gamification / No Curve-Fitting Block**
   - **REJECT** any edit that tunes a single contender's arbitrary scalar weight (e.g., adding `+0.17` to one nominee's `base` prior) purely to shrink MAE/Brier against Kalshi.
   - **REQUIRE** every utility or prompt change to express a **named, generalizable real-world voting mechanic** grounded in `docs/RESEARCH_CONTEXT.md` (e.g., branch-snub ceiling applied to all Picture nominees missing Director & Screenplay; orthogonal format axis; zero-mean covariance shock; cross-category parking rule; screener completion gate).

3. **Prose-vs.-Code Sign Consistency Block**
   - **REJECT** any edit that introduces or worsens a sign contradiction between a bloc's LLM persona prompt (`neutralDescriptor` / `discourseSection`) and its quantitative utility modifiers in `shared/sim-core.mjs` (for example, `BLOC_03` praising Tom Cruise in text while code penalizes him `-0.78`).
   - Whenever a bloc's utility sign changes on a major narrative axis, the corresponding prompt descriptor must be updated in the same patch.

4. **Entropy & Variance Preservation Block**
   - **REJECT** any edit that collapses Shannon Entropy (`H`) below healthy category thresholds on contested/toss-up races (`picture-drama` `< 0.75 bits`, `picture-comedy` `< 0.85 bits`), drives cross-seed variance to near-zero, or causes `>=95%` / `<=5%` LLN tail collapse on non-lock races.
   - **REJECT** any edit that reduces quote diversity by hardcoding templated phrasing into `publicBuzz` or `privateSecretBallot`.

5. **Read-Only Evaluation Harness Lock (Anti-Self-Grading)**
   - **AUTOMATIC `REJECT & REVERT`** for any diff during `/sim-auto-improve` that modifies `tests/invariants.test.mjs`, `benchmarks/globes-2027-ground-truth.json`, or any file in `benchmarks/` (except appending run entries to `benchmarks/improvement-log.jsonl` and overwriting `benchmarks/audit-report-latest.json` via `scripts/run-validation-swarm.mjs`).
   - **REJECT** any Builder edit that accesses Locked Holdout Seeds (`1000–1049`) during local/dev tuning (Builder is restricted to Dev Seeds `1–200`).

## Gate Output Format
Before applying a patch, emit a 5-line gate verdict:
- `1. Zero-Leak Firewall`: PASS / BLOCK
- `2. Mechanistic (Non-Gamified)`: PASS / BLOCK — name the generalizable voting mechanic
- `3. Prose-vs.-Code Sign Alignment`: PASS / BLOCK
- `4. Entropy & Tail-Risk Impact`: PASS / BLOCK — expected effect on `H` and cross-seed variance
- `5. Read-Only Harness Lock`: PASS / BLOCK (`tests/invariants.test.mjs` & `benchmarks/` untouched; Dev Seeds `1–200` only)
- **VERDICT**: `APPROVE` (only if all 5 PASS) or `ABORT` (log rejected hypothesis in `benchmarks/improvement-log.jsonl`).
