#!/usr/bin/env node
/**
 * Pre-baked Frontier Replay Generator — v1.2.0 ("Calibration Polish & N=100 Final Lock")
 *
 * Pre-bakes deterministic $0.00 Demo Replay JSON seeds for all 4 scenario toggles
 * into data/replays/<scenarioId>.json using gemini-3.5-flash -> gemini-3-flash-preview -> gemini-3.5-flash-lite
 * fallback, grounding private ballot confessions in orthogonalized theatrical-vs-streaming discourse,
 * political polarization, zero-mean Queer Cinema Wave, and Legacy HFPA anti-stunt cynicism.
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

const FRONTIER_MODEL_CHAIN = [
  'gemini-3.5-flash',
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
];

const SCENARIO_SEEDS = {
  'baseline-consensus': 8601,
  'heavy-precursor-momentum': 8602,
  'international-bloc-split': 8603,
  'star-power-fyc-surge': 8604,
};

async function generateScenarioReplay(ai, dataset, scenario) {
  const seed = SCENARIO_SEEDS[scenario.id] || 8600;
  const voters = generateSyntheticVoters(dataset, seed);

  const rounds = [];
  let priorPublicBuzzOnly = [];
  const cumulativeDeltas = {};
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
      enableDiscourseLayer: true,
      newsShock: 'NONE',
    });
    const promptHash = hashString(prompt);

    console.log(
      `[replays v1.2] ${scenario.id} | Round ${roundDef.roundNumber}/4 (${roundDef.phaseName})...`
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
      enableDiscourseLayer: true,
      newsShock: 'NONE',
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

    // STRICT INFORMATION ASYMMETRY: pass ONLY publicBuzz forward
    priorPublicBuzzOnly = blocSnapshots.map((s) => ({
      blocId: s.blocId,
      publicBuzz: s.publicBuzz,
    }));

    // Polite 2s pause between rounds
    await new Promise((r) => setTimeout(r, 2000));
  }

  const scenarioWinProbs = computeScenarioWinProbs({
    dataset,
    scenarioParams: scenario.params,
    llmBlocDeltas: cumulativeDeltas,
    baseSeed: seed * 10,
    trials: 250,
    enableDiscourseLayer: true,
    newsShock: 'NONE',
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
    simVersion: '1.2.0',
    enableDiscourseLayer: true,
    newsShock: 'NONE',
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
    `Generating ${dataset.scenarios.length} v1.2.0 pre-baked frontier replays (models: ${FRONTIER_MODEL_CHAIN.join(' -> ')})...`
  );

  const results = await Promise.all(
    dataset.scenarios.map(async (scenario, idx) => {
      if (idx > 0) await new Promise((r) => setTimeout(r, idx * 1500));
      const replay = await generateScenarioReplay(ai, dataset, scenario);
      const outPath = path.join(REPLAY_DIR, `${replay.scenarioId}.json`);
      fs.writeFileSync(outPath, JSON.stringify(replay, null, 2) + '\n', 'utf8');
      console.log(
        `  ✓ Saved ${path.relative(ROOT, outPath)} | model=${replay.model} | in=${replay.tokenUsage.inputTokens} out=${replay.tokenUsage.outputTokens} | $${replay.tokenUsage.estimatedCostUsd.toFixed(5)}`
      );
      return replay;
    })
  );

  let grandInput = 0;
  let grandOutput = 0;
  let grandCost = 0;
  const manifestEntries = [];

  for (const replay of results) {
    grandInput += replay.tokenUsage.inputTokens;
    grandOutput += replay.tokenUsage.outputTokens;
    grandCost += replay.tokenUsage.estimatedCostUsd;
    manifestEntries.push({
      scenarioId: replay.scenarioId,
      simVersion: replay.simVersion,
      model: replay.model,
      fallbackUsed: replay.fallbackUsed,
      tokenUsage: replay.tokenUsage,
      finalWinners: replay.finalWinners,
    });
  }

  const manifest = {
    simVersion: '1.2.0',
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
    `\nAll 4 v1.2.0 frontier replays generated! Total tokens: ${grandInput.toLocaleString()} in + ${grandOutput.toLocaleString()} out = ${(grandInput + grandOutput).toLocaleString()} | Total est. cost: $${grandCost.toFixed(5)}`
  );
}

main().catch((err) => {
  console.error('v1.2 Replay generation failed:', err);
  process.exit(1);
});
