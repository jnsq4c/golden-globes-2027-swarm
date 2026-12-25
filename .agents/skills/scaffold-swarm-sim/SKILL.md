---
name: scaffold-swarm-sim
description: Enforces our proven v2 multi-agent swarm architecture: hybrid LLM + procedural hydration, de-biased Monte Carlo sweeps, pre-baked frontier replays, and information-asymmetry guardrails.
---

# Scaffold Swarm Simulation (v2 Blueprint)

Follow these four mandatory engineering patterns for every multi-agent swarm simulation in this workspace:

## 1. Hybrid LLM + Procedural Architecture
- **Never** make a separate LLM call per micro-event, frame tick, or ambient chatter line.
- Use **batched structured JSON calls** on `gemini-3.5-flash-lite` (`@google/genai`) for strategic rounds, bloc sentiment shifts, coalition pivots, and final ballot/decision outputs.
- **Procedurally hydrate** high-frequency ambient chatter, particle trajectories, cluster cohesion, and visual movement from the live agent/bloc state so full live runs stay well under **$1.00**.
- Track input/output token counts and real-time USD cost on every LLM call and surface them in the corner HUD.

## 2. De-Biased Monte Carlo Harness (`scripts/run-sweep.mjs`)
- Use **neutral, non-leading agent/persona descriptors** and **neutral scenario prompts** with zero outcome-hinting or leading framing.
- Execute **N >= 20 concurrent seeds** (with bounded concurrency, exponential retry/backoff, and jitter) on `gemini-3.5-flash-lite`.
- Track live token usage and USD cost across the entire sweep and persist structured metrics to `benchmarks/sweep-results.json`.
- Output a real-world benchmark comparison table (e.g., `Swarm % vs. Kalshi % vs. Polymarket %`) plus honest divergences and top contrarian edges.

## 3. Pre-Baked Frontier Replay Pipeline (`data/replays/` + `scripts/validate-replays.mjs`)
- Pre-bake deterministic `$0.00` Demo Replay JSON seeds for **every** scenario toggle using a stronger Gemini reasoning model (falling back cleanly to `gemini-3-flash-preview` if a higher-tier model hits Free Tier RPD/RPM quotas).
- Validate **100%** of replay files in `scripts/validate-replays.mjs` against the application's strict schema before shipping.
- Wire the pre-baked replays as the default `$0.00` (`REPLAY $0`) experience for public visitors, with seamless one-click switching to `LIVE API` mode.

## 4. Information-Asymmetry Guardrails
- Strictly separate **observer-only hidden state** (e.g., private voter whispers, secret ballot rationale, backchannel gossip) from **public / decision-maker context**.
- Public deliberation prompts passed to other voter blocs or decision makers must NEVER contain any other bloc's `privateRationale`, `secretBallot`, or `hiddenState` fields.
- Programmatically assert in `scripts/validate-replays.mjs` that private state is cleanly separated and never leaks into public chatter or cross-bloc prompts.
