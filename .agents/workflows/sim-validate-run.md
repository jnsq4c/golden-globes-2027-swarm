---
description: Run strict replay zero-leak validation plus the 6-agent post-run realism & anti-gamification validation swarm, and print a concise audit scorecard.
---

# `/sim-validate-run` — Full Simulation & Realism Audit

Follow these exact steps to audit the latest sweep and pre-baked replays:

1. **Read the auditor rubric**: Load `.agents/skills/sim-realism-auditor/SKILL.md`.
2. **Verify pre-baked replay schema & information asymmetry**:
   ```bash
   node scripts/validate-replays.mjs
   ```
   Confirm `4/4` replays pass with `0` private-ballot leaks and `0` market-odds leaks.
3. **Run the 6-agent post-run validation swarm** (Stage A deterministic firewall + entropy + calibration math; Stage B 6 parallel `gemini-3.5-flash-lite` audit agents):
   ```bash
   npm run audit:swarm
   ```
   Optionally target a specific sweep file with `node scripts/run-validation-swarm.mjs --sweep public/data/sweep_v1_2_n100.json`.
4. **Inspect `benchmarks/audit-report-latest.json`** and present a concise scorecard covering:
   - **Composite Fitness Score (0–100)** and all 4 sub-scores (Integrity `25%`, Calibration `35%`, Entropy `20%`, Coherence `20%`)
   - **Firewall & Zero-Leak Status** (`benchmarks/` import check, causal cutoff, market-odds check, prose-vs.-code sign alignment)
   - **Entropy & Diversity Health** (per-category Shannon Entropy `H`, tail-collapse flags, quote diversity ratio)
   - **Broken Sim Artifacts vs. Justified Contrarian Edges** (from `real_world_comparator_agent`)
   - **Top 1–3 Mechanistic Patch Recommendations** (from `improvement_architect_agent`) + **1 Bold Exploration Hypothesis** (from `entropy_experiment_agent`)
   - **Exact Audit Token Count & USD Cost**
