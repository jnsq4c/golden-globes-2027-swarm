#!/usr/bin/env node
/**
 * De-Biased Monte Carlo Benchmark Harness — v1.1.0 ("Discourse, Politics & Backlash Layer")
 *
 * Runs N = 20 concurrent seeds on gemini-3.5-flash-lite (concurrency=3, 429 retryDelay handling)
 * with neutral v1.1 discourse prompts (ZERO market odds), writes public/data/sweep_v1_1.json
 * (keeping public/data/sweep_v1_0.json intact) and prints a side-by-side
 * v1.0 (Mechanics-Only) vs. v1.1 (Mechanics + Politics) vs. Kalshi table with MAE & Brier distance.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PHASE_DEFINITIONS,
  buildNeutralRoundPrompt,
  evaluateElectorateBallots,
  generateSyntheticVoters,
} from '../shared/sim-core.mjs';
import {
  createGeminiClient,
  generateStructuredJson,
  normalizeRoundOutput,
} from '../shared/gemini-client.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATASET_PATH = path.join(ROOT, 'data', 'globes2027.json');
const PUBLIC_DATA_DIR = path.join(ROOT, 'public', 'data');
const BENCH_DIR = path.join(ROOT, 'benchmarks');

const SWEEP_MODEL = 'gemini-3.5-flash-lite';
const NUM_RUNS = 20;
const CONCURRENCY = 3;

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;

  async function loop(workerNum) {
    if (workerNum > 0) {
      await new Promise((r) => setTimeout(r, workerNum * 1500));
    }
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
      await new Promise((r) => setTimeout(r, 1200));
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, (_, w) =>
    loop(w)
  );
  await Promise.all(workers);
  return results;
}

function computeCalibrationVsKalshi(dataset, categoriesMap) {
  const byCategory = {};
  let totalAbsErr = 0;
  let totalSqErr = 0;
  let totalCount = 0;

  for (const cat of dataset.categories) {
    let catAbsErr = 0;
    let catSqErr = 0;
    const winPct = categoriesMap[cat.id]?.winPct || {};

    for (const nom of cat.nominees) {
      const swarmP = (winPct[nom.id] ?? 0) / 100;
      const kalshiP = nom.kalshi / 100;
      const diff = swarmP - kalshiP;
      catAbsErr += Math.abs(diff) * 100;
      catSqErr += diff * diff;
      totalAbsErr += Math.abs(diff) * 100;
      totalSqErr += diff * diff;
      totalCount += 1;
    }

    byCategory[cat.id] = {
      maeVsKalshi: Number((catAbsErr / cat.nominees.length).toFixed(2)),
      brierVsKalshi: Number((catSqErr / cat.nominees.length).toFixed(4)),
    };
  }

  return {
    overall: {
      maeVsKalshi: Number((totalAbsErr / totalCount).toFixed(2)),
      brierVsKalshi: Number((totalSqErr / totalCount).toFixed(4)),
    },
    byCategory,
  };
}

async function runSingleSeed(ai, dataset, baselineScenario, seedIndex) {
  const seed = 9200 + seedIndex * 43;
  const consolidationSweep = [0.25, 0.5, 0.75];
  const consolidationRate = consolidationSweep[seedIndex % consolidationSweep.length];
  const seedScenarioParams = {
    ...baselineScenario.params,
    strategicConsolidationRate: consolidationRate,
  };

  const finalRoundDef = PHASE_DEFINITIONS[3];
  const basePrompt = buildNeutralRoundPrompt({
    dataset,
    scenario: baselineScenario,
    roundDef: finalRoundDef,
    priorPublicBuzzOnly: [],
    enableDiscourseLayer: true,
    newsShock: 'NONE',
  });
  const seedPrompt = `${basePrompt}\n\nSimulation Seed #${seedIndex + 1} (Independent v1.1 Monte Carlo sample with strategic consolidation prior=${consolidationRate}). Capture realistic ballot-box uncertainty, political/tone polarization, theatrical-vs-streaming debates, and institutional anti-stunt skepticism across the 9 journalist blocs without repeating generic consensus.`;

  const res = await generateStructuredJson({
    ai,
    models: [SWEEP_MODEL],
    prompt: seedPrompt,
    temperature: 0.92,
  });

  const { blocSnapshots } = normalizeRoundOutput(
    res.data,
    dataset,
    finalRoundDef.defaultHeadline
  );

  const llmBlocDeltas = {};
  for (const snap of blocSnapshots) {
    llmBlocDeltas[snap.blocId] = snap.categoryDeltas;
  }

  const voters = generateSyntheticVoters(dataset, seed);
  const evalRes = evaluateElectorateBallots({
    dataset,
    voters,
    scenarioParams: seedScenarioParams,
    llmBlocDeltas,
    seed,
    roundIndex: 3,
    enableDiscourseLayer: true,
    newsShock: 'NONE',
  });

  console.log(
    `  [v1.1 seed ${String(seedIndex + 1).padStart(2, '0')}/${NUM_RUNS}] consol=${consolidationRate.toFixed(2)} | Drama=${evalRes.winners['picture-drama']} | M/C=${evalRes.winners['picture-comedy']} | Dir=${evalRes.winners['director']} | tokens=${res.usage.inputTokens}+${res.usage.outputTokens} ($${res.usage.estimatedCostUsd.toFixed(5)})`
  );

  return {
    seed,
    consolidationRate,
    winners: evalRes.winners,
    categoryShares: evalRes.categoryShares,
    blocSnapshots,
    usage: res.usage,
  };
}

async function main() {
  const dataset = JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'));
  const baselineScenario = dataset.scenarios[0];
  const ai = createGeminiClient();

  const v10Path = path.join(PUBLIC_DATA_DIR, 'sweep_v1_0.json');
  const v10Benchmark = fs.existsSync(v10Path)
    ? JSON.parse(fs.readFileSync(v10Path, 'utf8'))
    : null;

  console.log(
    `Starting v1.1.0 N=${NUM_RUNS} De-Biased Monte Carlo Sweep (Discourse Layer ON) on ${SWEEP_MODEL} (concurrency=${CONCURRENCY})...\n`
  );

  const seedIndices = Array.from({ length: NUM_RUNS }, (_, i) => i);
  const runs = await runPool(seedIndices, CONCURRENCY, (idx) =>
    runSingleSeed(ai, dataset, baselineScenario, idx)
  );

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCostUsd = 0;
  for (const r of runs) {
    totalInputTokens += r.usage.inputTokens;
    totalOutputTokens += r.usage.outputTokens;
    totalCostUsd += r.usage.estimatedCostUsd;
  }

  const categoriesOut = {};
  for (const cat of dataset.categories) {
    const winCounts = Object.fromEntries(cat.nominees.map((n) => [n.id, 0]));
    const shareSums = Object.fromEntries(cat.nominees.map((n) => [n.id, 0]));

    for (const r of runs) {
      winCounts[r.winners[cat.id]] += 1;
      for (const nom of cat.nominees) {
        shareSums[nom.id] += r.categoryShares[cat.id][nom.id] || 0;
      }
    }

    const winPct = {};
    const avgVoteSharePct = {};
    let topEdge = null;

    for (const nom of cat.nominees) {
      const wp = Number(((winCounts[nom.id] / NUM_RUNS) * 100).toFixed(1));
      const avs = Number((shareSums[nom.id] / NUM_RUNS).toFixed(1));
      winPct[nom.id] = wp;
      avgVoteSharePct[nom.id] = avs;

      const delta = Number((wp - nom.kalshi).toFixed(1));
      if (!topEdge || Math.abs(delta) > Math.abs(topEdge.deltaVsKalshi)) {
        topEdge = {
          nomineeId: nom.id,
          nomineeName: nom.name,
          swarmPct: wp,
          kalshiPct: nom.kalshi,
          polymarketPct: nom.polymarket,
          deltaVsKalshi: delta,
        };
      }
    }

    categoriesOut[cat.id] = {
      winPct,
      avgVoteSharePct,
      topContrarianEdge: topEdge,
    };
  }

  const calibrationV11 = computeCalibrationVsKalshi(dataset, categoriesOut);
  const calibrationV10 = v10Benchmark
    ? computeCalibrationVsKalshi(dataset, v10Benchmark.categories)
    : null;

  // Collect sharpest private ballot-reasoning quotes across the v1.1 sweep
  const blocNameMap = Object.fromEntries(dataset.blocs.map((b) => [b.id, b.name]));
  const sharpestPrivateQuotes = [];
  const pickedBlocs = new Set();
  for (const r of runs.slice(0, 8)) {
    for (const snap of r.blocSnapshots) {
      if (
        !pickedBlocs.has(snap.blocId) &&
        snap.privateSecretBallot &&
        snap.privateSecretBallot.length >= 65
      ) {
        pickedBlocs.add(snap.blocId);
        sharpestPrivateQuotes.push({
          blocId: snap.blocId,
          blocName: blocNameMap[snap.blocId] || snap.blocId,
          category: 'Full Ballot (v1.1 Private KPMG Confession)',
          quote: snap.privateSecretBallot,
        });
      }
    }
    if (sharpestPrivateQuotes.length >= 9) break;
  }

  const benchmark = {
    generatedAt: new Date().toISOString(),
    simVersion: '1.1.0',
    enableDiscourseLayer: true,
    model: SWEEP_MODEL,
    runs: NUM_RUNS,
    scenarioId: baselineScenario.id,
    tokenUsage: {
      totalInputTokens,
      totalOutputTokens,
      totalCostUsd: Number(totalCostUsd.toFixed(6)),
      avgCostPerRunUsd: Number((totalCostUsd / NUM_RUNS).toFixed(6)),
    },
    calibration: calibrationV11,
    categories: categoriesOut,
    sharpestPrivateQuotes,
  };

  fs.mkdirSync(PUBLIC_DATA_DIR, { recursive: true });
  fs.mkdirSync(BENCH_DIR, { recursive: true });

  const v11PublicPath = path.join(PUBLIC_DATA_DIR, 'sweep_v1_1.json');
  const benchPath = path.join(BENCH_DIR, 'sweep-results.json');
  fs.writeFileSync(v11PublicPath, JSON.stringify(benchmark, null, 2) + '\n', 'utf8');
  fs.writeFileSync(benchPath, JSON.stringify(benchmark, null, 2) + '\n', 'utf8');

  // Ensure v1.0 archived JSON also has calibration metrics attached without altering its probabilities
  if (v10Benchmark && !v10Benchmark.calibration && calibrationV10) {
    v10Benchmark.simVersion = '1.0.0';
    v10Benchmark.enableDiscourseLayer = false;
    v10Benchmark.calibration = calibrationV10;
    fs.writeFileSync(v10Path, JSON.stringify(v10Benchmark, null, 2) + '\n', 'utf8');
  }

  console.log('\n=== A/B CALIBRATION TABLE: v1.0 (Mechanics) vs. v1.1 (+Politics) vs. KALSHI ===');
  console.log('| Category | Contender | v1.0 Win % | v1.1 Win % | Kalshi % | Shift (v1.1-v1.0) | v1.1 Edge vs Kalshi |');
  console.log('|---|---|---:|---:|---:|---:|---:|');

  for (const cat of dataset.categories) {
    const sorted = [...cat.nominees].sort(
      (a, b) =>
        (categoriesOut[cat.id].winPct[b.id] || 0) - (categoriesOut[cat.id].winPct[a.id] || 0) ||
        b.kalshi - a.kalshi
    );
    for (const nom of sorted) {
      const p10 = v10Benchmark?.categories?.[cat.id]?.winPct?.[nom.id] ?? 0;
      const p11 = categoriesOut[cat.id].winPct[nom.id] ?? 0;
      if (p10 === 0 && p11 === 0 && nom.kalshi < 5) continue;
      const shift = Number((p11 - p10).toFixed(1));
      const edge11 = Number((p11 - nom.kalshi).toFixed(1));
      console.log(
        `| ${cat.shortName} | ${nom.name} | ${p10.toFixed(1)}% | ${p11.toFixed(1)}% | ${nom.kalshi}% | ${shift >= 0 ? '+' : ''}${shift.toFixed(1)}pp | ${edge11 >= 0 ? '+' : ''}${edge11.toFixed(1)}pp |`
      );
    }
  }

  console.log('\n=== CALIBRATION DISTANCE TO KALSHI (LOWER = CLOSER) ===');
  if (calibrationV10) {
    console.log(
      `OVERALL: v1.0 MAE=${calibrationV10.overall.maeVsKalshi}pp (Brier=${calibrationV10.overall.brierVsKalshi}) -> v1.1 MAE=${calibrationV11.overall.maeVsKalshi}pp (Brier=${calibrationV11.overall.brierVsKalshi})`
    );
    for (const cat of dataset.categories) {
      const c10 = calibrationV10.byCategory[cat.id];
      const c11 = calibrationV11.byCategory[cat.id];
      console.log(
        `  ${cat.shortName.padEnd(16)}: v1.0 MAE=${String(c10.maeVsKalshi).padStart(5)}pp (Brier ${c10.brierVsKalshi}) -> v1.1 MAE=${String(c11.maeVsKalshi).padStart(5)}pp (Brier ${c11.brierVsKalshi})`
      );
    }
  }

  console.log(`\nSaved ${path.relative(ROOT, v11PublicPath)} (kept public/data/sweep_v1_0.json intact)`);
  console.log(
    `Model: ${SWEEP_MODEL} | Runs: ${NUM_RUNS} | Tokens: ${totalInputTokens.toLocaleString()} in + ${totalOutputTokens.toLocaleString()} out = ${(totalInputTokens + totalOutputTokens).toLocaleString()} | Total Cost: $${totalCostUsd.toFixed(5)} ($${(totalCostUsd / NUM_RUNS).toFixed(5)}/run)`
  );
}

main().catch((err) => {
  console.error('v1.1 Monte Carlo sweep failed:', err);
  process.exit(1);
});
