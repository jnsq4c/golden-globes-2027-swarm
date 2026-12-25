#!/usr/bin/env node
/**
 * Pre-baked Frontier Replay Generator (Pattern 3 of scaffold-swarm-sim)
 *
 * Pre-bakes deterministic $0.00 Demo Replay JSON seeds for all 4 scenario toggles
 * into data/replays/<scenarioId>.json using a stronger Gemini reasoning model,
 * falling back cleanly to gemini-3-flash-preview if a higher-tier model hits quota.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PHASE_DEFINITIONS,
  buildNeutralRoundPrompt,
  computeScenarioWinProbs,
  evaluateElectorateBallots,
  generateSyntheticVoters,
  hashString,
} from '../shared/sim-core.mjs';
import {
  createGeminiClient,
  generateStructuredJson,
  normalizeRoundOutput,
} from '../shared/gemini-client.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATASET_PATH = path.join(ROOT, 'data', 'globes2027.json');
const REPLAY_DIR = path.join(ROOT, 'data', 'replays');

// Stronger frontier model with clean fallback to gemini-3-flash-preview
const FRONTIER_MODEL_CHAIN = ['gemini-3.5-flash', 'gemini-3-flash-preview'];

const SCENARIO_SEEDS = {
  'baseline-consensus': 8401,
  'heavy-precursor-momentum': 8402,
  'international-bloc-split': 8403,
  'star-power-fyc-surge': 8404,
};

async function generateScenarioReplay(ai, dataset, scenario) {
  const seed = SCENARIO_SEEDS[scenario.id] || 8400;
  const voters = generateSyntheticVoters(dataset, seed);

  const rounds = [];
  let priorPublicBuzzOnly = [];
  let cumulativeDeltas = {};
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCostUsd = 0;
  let activeModel = FRONTIER_MODEL_CHAIN[0];
  let fallbackUsed = false;

  for (let rIdx = 0; rIdx < PHASE_DEFINITIONS.length; rIdx++) {
    const roundDef = PHASE_DEFINITIONS[rIdx];
    const prompt = buildNeutralRoundPrompt({
      dataset,
      scenario,
      roundDef,
      priorPublicBuzzOnly,
    });
    const promptHash = hashString(prompt);

    console.log(
      `[replays] ${scenario.id} | Round ${roundDef.roundNumber}/4 (${roundDef.phaseName})...`
    );

    const res = await generateStructuredJson({
      ai,
      models: FRONTIER_MODEL_CHAIN,
      prompt,
      temperature: 0.72,
    });

    activeModel = res.model;
    if (res.fallbackUsed) fallbackUsed = true;
    totalInputTokens += res.usage.inputTokens;
    totalOutputTokens += res.usage.outputTokens;
    totalCostUsd += res.usage.estimatedCostUsd;

    const { headline, blocSnapshots } = normalizeRoundOutput(
      res.data,
      dataset,
      roundDef.defaultHeadline
    );

    // Accumulate deltas smoothly across rounds (0.35 carry-over + 0.65 new shift)
    for (const snap of blocSnapshots) {
      if (!cumulativeDeltas[snap.blocId]) cumulativeDeltas[snap.blocId] = {};
      for (const [catId, nomDeltas] of Object.entries(snap.categoryDeltas)) {
        if (!cumulativeDeltas[snap.blocId][catId]) cumulativeDeltas[snap.blocId][catId] = {};
        for (const [nomId, val] of Object.entries(nomDeltas)) {
          const prev = cumulativeDeltas[snap.blocId][catId][nomId] || 0;
          cumulativeDeltas[snap.blocId][catId][nomId] = Number(
            Math.max(-1.4, Math.min(1.4, prev * 0.45 + val)).toFixed(3)
          );
        }
      }
    }

    const evalRes = evaluateElectorateBallots({
      dataset,
      voters,
      scenarioParams: scenario.params,
      llmBlocDeltas: cumulativeDeltas,
      seed,
      roundIndex: rIdx,
    });

    rounds.push({
      roundNumber: roundDef.roundNumber,
      phaseName: roundDef.phaseName,
      dateLabel: roundDef.dateLabel,
      headline,
      publicContextPromptHash: promptHash,
      privateFieldsExcludedFromPrompt: true,
      blocSnapshots,
      categoryShares: evalRes.categoryShares,
    });

    // STRICT INFORMATION ASYMMETRY: pass ONLY publicBuzz forward, never privateSecretBallot
    priorPublicBuzzOnly = blocSnapshots.map((s) => ({
      blocId: s.blocId,
      publicBuzz: s.publicBuzz,
    }));
  }

  // Calibrated win probabilities for this scenario across 250 correlated bloc-shock seeds
  const scenarioWinProbs = computeScenarioWinProbs({
    dataset,
    scenarioParams: scenario.params,
    llmBlocDeltas: cumulativeDeltas,
    baseSeed: seed * 10,
    trials: 250,
  });

  const finalRound = rounds[rounds.length - 1];
  const finalWinners = {};
  for (const cat of dataset.categories) {
    let bestId = cat.nominees[0].id;
    let bestVal = -1;
    for (const nom of cat.nominees) {
      const val = finalRound.categoryShares[cat.id][nom.id] ?? 0;
      if (val > bestVal) {
        bestVal = val;
        bestId = nom.id;
      }
    }
    finalWinners[cat.id] = bestId;
  }

  return {
    schemaVersion: '2.0.0',
    scenarioId: scenario.id,
    generatedAt: new Date().toISOString(),
    model: activeModel,
    fallbackUsed,
    seed,
    voterCount: dataset.event.syntheticVoterCount,
    tokenUsage: {
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens,
      estimatedCostUsd: Number(totalCostUsd.toFixed(6)),
    },
    rounds,
    finalWinners,
    scenarioWinProbs,
  };
}

async function main() {
  const dataset = JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'));
  fs.mkdirSync(REPLAY_DIR, { recursive: true });
  const ai = createGeminiClient();

  console.log(
    `Generating ${dataset.scenarios.length} pre-baked frontier replays (models: ${FRONTIER_MODEL_CHAIN.join(' -> ')})...`
  );

  // Run all 4 scenarios in parallel (4 rounds sequential per scenario -> fast & clean)
  const results = await Promise.all(
    dataset.scenarios.map((scenario) => generateScenarioReplay(ai, dataset, scenario))
  );

  let grandInput = 0;
  let grandOutput = 0;
  let grandCost = 0;

  const manifestEntries = [];
  for (const replay of results) {
    const outPath = path.join(REPLAY_DIR, `${replay.scenarioId}.json`);
    fs.writeFileSync(outPath, JSON.stringify(replay, null, 2) + '\n', 'utf8');
    grandInput += replay.tokenUsage.inputTokens;
    grandOutput += replay.tokenUsage.outputTokens;
    grandCost += replay.tokenUsage.estimatedCostUsd;
    manifestEntries.push({
      scenarioId: replay.scenarioId,
      model: replay.model,
      fallbackUsed: replay.fallbackUsed,
      tokenUsage: replay.tokenUsage,
      finalWinners: replay.finalWinners,
    });
    console.log(
      `  ✓ Saved ${path.relative(ROOT, outPath)} | model=${replay.model} | in=${replay.tokenUsage.inputTokens} out=${replay.tokenUsage.outputTokens} | $${replay.tokenUsage.estimatedCostUsd.toFixed(5)}`
    );
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    totalInputTokens: grandInput,
    totalOutputTokens: grandOutput,
    totalCostUsd: Number(grandCost.toFixed(6)),
    replays: manifestEntries,
  };
  fs.writeFileSync(
    path.join(REPLAY_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf8'
  );

  console.log(
    `\nAll 4 frontier replays generated! Total tokens: ${grandInput.toLocaleString()} in + ${grandOutput.toLocaleString()} out = ${(grandInput + grandOutput).toLocaleString()} | Total est. cost: $${grandCost.toFixed(5)}`
  );
}

main().catch((err) => {
  console.error('Replay generation failed:', err);
  process.exit(1);
});
