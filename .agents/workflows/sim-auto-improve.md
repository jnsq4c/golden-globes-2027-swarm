---
description: Bounded autonomous keep-or-revert continuous improvement loop for golden-globes-2027-swarm with anti-gamification gating, spend caps, and exploration budget.
---

# `/sim-auto-improve` — Bounded Autonomous Keep-or-Revert Improvement Loop

Safely iterate on simulation realism using the 6-agent validation swarm (`sim-realism-auditor`) and mechanistic change gate (`sim-change-gater`).

## Hard Guardrails
- **Branch Isolation**: ALWAYS create and work on `auto/globes-improve-<YYYYMMDD-HHMM>`. **NEVER** commit or push directly to `main`.
- **Read-Only Evaluation Harness**: **NEVER** modify `tests/invariants.test.mjs` or `benchmarks/globes-2027-ground-truth.json`. Any diff touching them is an automatic `REJECT & REVERT`.
- **Dev vs. Locked Holdout Seed Split**:
  - Builder local/dev checks may ONLY use **Dev Seeds (`1–200`)** (`--seed-split dev`).
  - **Locked Holdout Seeds (`1000–1049`)** are reserved strictly for post-patch independent evaluation inside `scripts/run-validation-swarm.mjs --run-holdout`.
- **Blind Cross-Model Judge**: Stage B runs on `gemini-3-flash-preview` (with 45s `AbortSignal.timeout` and automatic fallback to `gemini-3.5-flash-lite` on timeout or `429`), receiving ONLY raw `git diff`, deterministic telemetry, and holdout sweep JSON (zero Builder rationale or commit messages).
- **Iteration Ceiling**: Default `MAX_ITERATIONS=3` (configurable, hard ceiling `5`).
- **Budget Ceiling**: Hard spend cap **`$1.00` USD** per session. Stop early if remaining budget `< $0.25` OR after **`2` consecutive reverts**.
- **Anti-Repeat Memory**: Log every kept and reverted hypothesis in `benchmarks/improvement-log.jsonl` and never re-attempt a previously reverted hypothesis.

## Execution Procedure

1. **Load Guardrail Skills**: Read `.agents/skills/sim-realism-auditor/SKILL.md` and `.agents/skills/sim-change-gater/SKILL.md`.
2. **Create Isolated Branch**:
   ```bash
   git checkout -b auto/globes-improve-$(date +%Y%m%d-%H%M)
   ```
3. **Establish Baseline Fitness**:
   - Run `npm run test:invariants` and `npm run audit:swarm` to record `baselineFitness`, `baselineMetrics`, and initial session USD spend from `benchmarks/audit-report-latest.json`.
   - Read `benchmarks/improvement-log.jsonl` (if present) to avoid repeating dead-end hypotheses.
4. **Iterative Keep-or-Revert Loop (`iter = 1 .. MAX_ITERATIONS`)**:
   - Check stop conditions: `sessionSpendUsd > 0.75` (remaining `< $0.25`) OR `consecutiveReverts >= 2` → break.
   - **Select Hypothesis**:
     - Iterations 1–2 (and 4–5): pick the `#1` un-attempted mechanistic recommendation from `improvement_architect_agent` in `benchmarks/audit-report-latest.json`.
     - **Iteration 3 (`EXPLORATION` slot)**: allow selecting the bold experimental hypothesis from `entropy_experiment_agent` to test a novel real-world voting mechanic without overfitting to Kalshi.
   - **Pass Through `sim-change-gater`**:
     - Evaluate the proposed diff against all 5 hard block conditions (Zero-Leak Firewall, Mechanistic/Non-Gamified, Prose-vs.-Code Sign Alignment, Entropy Preservation, Read-Only Harness Lock).
     - If `ABORT`, log `{ iteration, status: "gated_abort", hypothesis, reason }` to `benchmarks/improvement-log.jsonl` and continue to next candidate.
   - **Apply, Test Invariants, Build, Holdout Sweep & Blind Cross-Model Audit**:
     1. Apply the mechanistic patch to `shared/sim-core.mjs` / `data/globes2027.json` (and optionally sanity-check locally on **Dev Seeds `1–200`** only).
     2. Run `npm run test:invariants` **BEFORE** spending any LLM tokens. If any invariant fails, revert immediately and log.
     3. Run `npm run build` (`tsc && vite build`). If build fails, revert and log.
     4. Run independent post-patch evaluation on **Locked Holdout Seeds (`1000–1049`)** + Blind Cross-Model Judge (`gemini-3-flash-preview` with 45s timeout & `gemini-3.5-flash-lite` fallback):
        ```bash
        node scripts/run-validation-swarm.mjs --run-holdout 20
        ```
        *(If Stage B ever stalls after the holdout sweep completes, resume without re-paying for the sweep via `node scripts/run-validation-swarm.mjs --resume-stage-b public/data/sweep_holdout_n20.json`.)*
        Track exact USD spend (`~$0.025` sweep + `~$0.008` blind judge).
   - **Keep-or-Revert Decision (Strictly on Locked Holdout Seeds + Blind Judge)**:
     - **KEEP** (commit to the isolated branch) ONLY if:
       - `npm run test:invariants` passed 100%, **AND**
       - Zero integrity, read-only harness, gamification, causal-cutoff, or hallucination regressions (`integrityHardFail === false`), **AND**
       - Either `fitnessDelta >= +1.5`, **OR** (for an `EXPLORATION` iteration) entropy or prose-to-mechanics coherence improved with `fitnessDelta >= -1.0`.
     - **REVERT** otherwise:
       ```bash
       git reset --hard HEAD
       git clean -fd public/data/sweep_holdout_*.json public/data/sweep_v1_2_dev_*.json
       ```
       Increment `consecutiveReverts` and append `{ iteration, status: "reverted", hypothesis, fitnessBefore, fitnessAfter, fitnessDelta, spendUsd, reason }` to `benchmarks/improvement-log.jsonl`.
5. **Final Summary for Human Review**:
   - Write `benchmarks/auto-improve-summary.md` comparing Baseline vs. Final branch holdout fitness, sub-scores, kept vs. reverted experiments, entropy/calibration deltas, and total session USD spend.
   - Do **NOT** merge or push to `main`; present the branch name and summary to the user for human review.
