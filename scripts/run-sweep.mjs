#!/usr/bin/env node
/**
 * De-Biased Monte Carlo Benchmark Harness — v1.2.0 ("Calibration Polish & N=100 Final Lock")
 *
 * Runs N = 100 (configurable via `--runs <N>`) concurrent seeds on gemini-3.5-flash-lite
 * (concurrency=3, 429 retryDelay handling) with neutral v1.2 discourse prompts (ZERO market odds)
 * and strategic_consolidation_rate swept across [0.25, 0.50, 0.75].
 *
 * Writes public/data/sweep_v1_2_n100.json (keeping public/data/sweep_v1_0.json and
 * public/data/sweep_v1_1.json intact) and prints the 3-stage calibration progression:
 * v1.0 (N=20) -> v1.1 (N=20) -> v1.2 (N=100) vs. Kalshi.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PHASE_DEFINITIONS,
  VOTING_SYSTEMS,
  buildNeutralRoundPrompt,
  evaluateElectorateBallots,
  generateSyntheticVoters,
} from '../shared/sim-core.mjs';
import {
  createGeminiClient,
  generateStructuredJson,
  normalizeRoundOutput,
} from '../shared/gemini-client.mjs';
import {
  DEFAULT_EVENT_ID,
  buildEventDataset,
  getEventPlugin,
} from '../events/registry.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATASET_PATH = path.join(ROOT, 'data', 'globes2027.json');
const PUBLIC_DATA_DIR = path.join(ROOT, 'public', 'data');
const BENCH_DIR = path.join(ROOT, 'benchmarks');

export const DEV_SEED_RANGE = Object.freeze({ start: 1, end: 200 });
export const HOLDOUT_SEED_RANGE = Object.freeze({ start: 1000, end: 1049 });

function parseCliArgs(argv) {
  let eventId = DEFAULT_EVENT_ID;
  let runs = 100;
  let concurrency = 3;
  let seedSplit = 'dev';
  let allowHoldoutEval = false;
  let outPath = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--event' && argv[i + 1]) {
      eventId = String(argv[i + 1]);
      i++;
    } else if (arg.startsWith('--event=')) {
      eventId = String(arg.split('=')[1]);
    } else if ((arg === '--runs' || arg === '--n') && argv[i + 1]) {
      runs = Math.max(1, parseInt(argv[i + 1], 10) || 100);
      i++;
    } else if (arg.startsWith('--runs=') || arg.startsWith('--n=')) {
      runs = Math.max(1, parseInt(arg.split('=')[1], 10) || 100);
    } else if (arg === '--concurrency' && argv[i + 1]) {
      concurrency = Math.max(1, parseInt(argv[i + 1], 10) || 3);
      i++;
    } else if (arg.startsWith('--concurrency=')) {
      concurrency = Math.max(1, parseInt(arg.split('=')[1], 10) || 3);
    } else if ((arg === '--seed-split' || arg === '--seeds') && argv[i + 1]) {
      seedSplit = String(argv[i + 1]).toLowerCase();
      i++;
    } else if (arg.startsWith('--seed-split=') || arg.startsWith('--seeds=')) {
      seedSplit = String(arg.split('=')[1]).toLowerCase();
    } else if (arg === '--allow-holdout-eval') {
      allowHoldoutEval = true;
    } else if (arg === '--out' && argv[i + 1]) {
      outPath = path.resolve(ROOT, argv[i + 1]);
      i++;
    } else if (arg.startsWith('--out=')) {
      outPath = path.resolve(ROOT, arg.split('=')[1]);
    }
  }
  if (seedSplit !== 'dev' && seedSplit !== 'holdout') {
    throw new Error(`Invalid --seeds/--seed-split "${seedSplit}". Must be "dev" or "holdout".`);
  }
  if (seedSplit === 'holdout' && !allowHoldoutEval) {
    throw new Error(
      'HOLDOUT_SEED_LOCK: Locked Holdout Seeds (1000-1049) are reserved strictly for post-patch evaluation via scripts/run-validation-swarm.mjs.'
    );
  }
  const range = seedSplit === 'holdout' ? HOLDOUT_SEED_RANGE : DEV_SEED_RANGE;
  const maxAllowed = range.end - range.start + 1;
  if (runs > maxAllowed) {
    throw new Error(
      `Requested --runs ${runs} exceeds ${seedSplit} seed split capacity (${range.start}-${range.end}, max=${maxAllowed}).`
    );
  }
  return { eventId, runs, concurrency, seedSplit, range, outPath };
}

const {
  eventId: EVENT_ID,
  runs: NUM_RUNS,
  concurrency: CONCURRENCY,
  seedSplit: SEED_SPLIT,
  range: SEED_RANGE,
  outPath: CLI_OUT_PATH,
} = parseCliArgs(process.argv.slice(2));
const SWEEP_MODEL = 'gemini-3.5-flash-lite';
const CHECKPOINT_PATH = `/tmp/sweep_${EVENT_ID}_${SEED_SPLIT}_n${NUM_RUNS}_checkpoint.jsonl`;

function loadCheckpoint() {
  const map = new Map();
  if (!fs.existsSync(CHECKPOINT_PATH)) return map;
  const lines = fs.readFileSync(CHECKPOINT_PATH, 'utf8').split(/\r?\n/).filter(Boolean);
  for (const line of lines) {
    try {
      const entry = JSON.parse(line);
      if (Number.isInteger(entry.seedIndex)) {
        map.set(entry.seedIndex, entry.result);
      }
    } catch {
      // ignore partial line
    }
  }
  return map;
}

function appendCheckpoint(seedIndex, result) {
  fs.appendFileSync(CHECKPOINT_PATH, JSON.stringify({ seedIndex, result }) + '\n', 'utf8');
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;

  async function loop(workerNum) {
    if (workerNum > 0) {
      await new Promise((r) => setTimeout(r, workerNum * 400));
    }
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
      await new Promise((r) => setTimeout(r, 250));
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

async function runSingleSeed(ai, dataset, eventPlugin, baselineScenario, seedIndex, checkpointMap) {
  if (checkpointMap.has(seedIndex)) {
    return checkpointMap.get(seedIndex);
  }
  const seed = SEED_RANGE.start + seedIndex;
  const consolidationSweep = [0.25, 0.5, 0.75];
  const consolidationRate = consolidationSweep[seedIndex % consolidationSweep.length];
  const seedScenarioParams = {
    ...baselineScenario.params,
    strategicConsolidationRate: consolidationRate,
  };

  const phases = eventPlugin?.electorate?.phases || PHASE_DEFINITIONS;
  const finalRoundDef = phases[phases.length - 1];
  const basePrompt = buildNeutralRoundPrompt({
    dataset,
    scenario: baselineScenario,
    roundDef: finalRoundDef,
    priorPublicBuzzOnly: [],
    enableDiscourseLayer: true,
    newsShock: 'NONE',
    eventPlugin,
  });
  const seedPrompt = `${basePrompt}\n\nSimulation Seed #${seedIndex + 1} (Independent Monte Carlo sample with strategic consolidation prior=${consolidationRate}). Capture realistic ballot-box uncertainty across the electorate blocs without repeating generic consensus.`;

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

  const voters = generateSyntheticVoters(dataset, seed, eventPlugin);
  const evalRes = evaluateElectorateBallots({
    dataset,
    voters,
    scenarioParams: seedScenarioParams,
    llmBlocDeltas,
    seed,
    roundIndex: 3,
    enableDiscourseLayer: true,
    newsShock: 'NONE',
    eventPlugin,
  });

  const firstCatId = dataset.categories[0]?.id;
  console.log(
    `  [${EVENT_ID} seed ${String(seedIndex + 1).padStart(3, '0')}/${NUM_RUNS}] consol=${consolidationRate.toFixed(2)} | ${firstCatId}=${evalRes.winners[firstCatId]} | tokens=${res.usage.inputTokens}+${res.usage.outputTokens} ($${res.usage.estimatedCostUsd.toFixed(5)})`
  );

  const result = {
    seed,
    consolidationRate,
    winners: evalRes.winners,
    nominatedByCategory: evalRes.nominatedByCategory || {},
    categoryShares: evalRes.categoryShares,
    blocSnapshots,
    usage: res.usage,
  };
  appendCheckpoint(seedIndex, result);
  return result;
}

async function main() {
  const eventPlugin = getEventPlugin(EVENT_ID);
  const dataset =
    EVENT_ID === DEFAULT_EVENT_ID
      ? JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'))
      : buildEventDataset(EVENT_ID);
  const baselineScenario = dataset.scenarios[0];
  const ai = createGeminiClient();
  const checkpointMap = loadCheckpoint();

  const v10Path = path.join(PUBLIC_DATA_DIR, 'sweep_v1_0.json');
  const v11Path = path.join(PUBLIC_DATA_DIR, 'sweep_v1_1.json');
  const v10Benchmark =
    EVENT_ID === DEFAULT_EVENT_ID && fs.existsSync(v10Path)
      ? JSON.parse(fs.readFileSync(v10Path, 'utf8'))
      : null;
  const v11Benchmark =
    EVENT_ID === DEFAULT_EVENT_ID && fs.existsSync(v11Path)
      ? JSON.parse(fs.readFileSync(v11Path, 'utf8'))
      : null;

  console.log(
    `Starting ${EVENT_ID} N=${NUM_RUNS} De-Biased Monte Carlo Sweep on ${SWEEP_MODEL} (split=${SEED_SPLIT}, concurrency=${CONCURRENCY}, resumed=${checkpointMap.size}/${NUM_RUNS})...\n`
  );

  const seedIndices = Array.from({ length: NUM_RUNS }, (_, i) => i);
  const runs = await runPool(seedIndices, CONCURRENCY, (idx) =>
    runSingleSeed(ai, dataset, eventPlugin, baselineScenario, idx, checkpointMap)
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
    const votingSystem = cat.votingSystem || eventPlugin.manifest.votingSystem;
    const winCounts = Object.fromEntries(cat.nominees.map((n) => [n.id, 0]));
    const shareSums = Object.fromEntries(cat.nominees.map((n) => [n.id, 0]));

    for (const r of runs) {
      if (votingSystem === VOTING_SYSTEMS.NOMINATION_SLATE) {
        const nomIds = r.nominatedByCategory?.[cat.id] || [];
        for (const id of nomIds) {
          if (id in winCounts) winCounts[id] += 1;
        }
      } else {
        winCounts[r.winners[cat.id]] += 1;
      }
      for (const nom of cat.nominees) {
        shareSums[nom.id] += r.categoryShares[cat.id]?.[nom.id] || 0;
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

      if (typeof nom.kalshi === 'number') {
        const delta = Number((wp - nom.kalshi).toFixed(1));
        if (!topEdge || Math.abs(delta) > Math.abs(topEdge.deltaVsKalshi)) {
          topEdge = {
            nomineeId: nom.id,
            nomineeName: nom.name,
            swarmPct: wp,
            kalshiPct: nom.kalshi,
            polymarketPct: nom.polymarket ?? null,
            deltaVsKalshi: delta,
          };
        }
      }
    }

    categoriesOut[cat.id] = {
      winPct,
      avgVoteSharePct,
      topContrarianEdge: topEdge,
    };
  }

  const hasKalshi = dataset.categories.every((c) =>
    c.nominees.every((n) => typeof n.kalshi === 'number')
  );
  const calibrationV12 = hasKalshi ? computeCalibrationVsKalshi(dataset, categoriesOut) : null;
  const calibrationV10 =
    hasKalshi && v10Benchmark ? computeCalibrationVsKalshi(dataset, v10Benchmark.categories) : null;
  const calibrationV11 =
    hasKalshi && v11Benchmark ? computeCalibrationVsKalshi(dataset, v11Benchmark.categories) : null;

  // Collect sharpest private ballot-reasoning quotes across the sweep
  const blocNameMap = Object.fromEntries(dataset.blocs.map((b) => [b.id, b.name]));
  const sharpestPrivateQuotes = [];
  const pickedBlocs = new Set();
  for (const r of runs.slice(0, 12)) {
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
          category: 'Full Ballot (Private Confession)',
          quote: snap.privateSecretBallot,
        });
      }
    }
    if (sharpestPrivateQuotes.length >= dataset.blocs.length) break;
  }

  const benchmark = {
    generatedAt: new Date().toISOString(),
    eventId: EVENT_ID,
    simVersion: eventPlugin.manifest.activeVersion || '1.2.0',
    seedSplit: SEED_SPLIT,
    seedRange: [SEED_RANGE.start, SEED_RANGE.start + NUM_RUNS - 1],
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
    calibration: calibrationV12,
    categories: categoriesOut,
    sharpestPrivateQuotes,
  };

  fs.mkdirSync(PUBLIC_DATA_DIR, { recursive: true });
  fs.mkdirSync(BENCH_DIR, { recursive: true });

  const defaultOutFile =
    EVENT_ID === DEFAULT_EVENT_ID
      ? SEED_SPLIT === 'holdout'
        ? `sweep_holdout_n${NUM_RUNS}.json`
        : `sweep_v1_2_dev_n${NUM_RUNS}.json`
      : `sweep_${EVENT_ID}_${SEED_SPLIT}_n${NUM_RUNS}.json`;
  const v12PublicPath = CLI_OUT_PATH || path.join(PUBLIC_DATA_DIR, defaultOutFile);
  const benchPath = path.join(BENCH_DIR, 'sweep-results.json');
  fs.writeFileSync(v12PublicPath, JSON.stringify(benchmark, null, 2) + '\n', 'utf8');
  if (SEED_SPLIT === 'dev' && EVENT_ID === DEFAULT_EVENT_ID) {
    fs.writeFileSync(benchPath, JSON.stringify(benchmark, null, 2) + '\n', 'utf8');
  }
  if (fs.existsSync(CHECKPOINT_PATH)) {
    fs.unlinkSync(CHECKPOINT_PATH);
  }

  console.log('\n=== 3-STAGE CALIBRATION TABLE: v1.0 (N=20) -> v1.1 (N=20) -> v1.2 (N=' + NUM_RUNS + ') vs. KALSHI ===');
  console.log('| Category | Contender | v1.0 % | v1.1 % | v1.2 % | Kalshi % | v1.2 Edge |');
  console.log('|---|---|---:|---:|---:|---:|---:|');

  for (const cat of dataset.categories) {
    const sorted = [...cat.nominees].sort(
      (a, b) =>
        (categoriesOut[cat.id].winPct[b.id] || 0) - (categoriesOut[cat.id].winPct[a.id] || 0) ||
        b.kalshi - a.kalshi
    );
    for (const nom of sorted) {
      const p10 = v10Benchmark?.categories?.[cat.id]?.winPct?.[nom.id] ?? 0;
      const p11 = v11Benchmark?.categories?.[cat.id]?.winPct?.[nom.id] ?? 0;
      const p12 = categoriesOut[cat.id].winPct[nom.id] ?? 0;
      if (p10 === 0 && p11 === 0 && p12 === 0 && nom.kalshi < 5) continue;
      const edge12 = Number((p12 - nom.kalshi).toFixed(1));
      console.log(
        `| ${cat.shortName} | ${nom.name} | ${p10.toFixed(1)}% | ${p11.toFixed(1)}% | ${p12.toFixed(1)}% | ${nom.kalshi}% | ${edge12 >= 0 ? '+' : ''}${edge12.toFixed(1)}pp |`
      );
    }
  }

  console.log('\n=== CALIBRATION DISTANCE TO KALSHI (LOWER = CLOSER) ===');
  if (calibrationV10 && calibrationV11) {
    console.log(
      `OVERALL: v1.0 MAE=${calibrationV10.overall.maeVsKalshi}pp (Brier=${calibrationV10.overall.brierVsKalshi}) -> v1.1 MAE=${calibrationV11.overall.maeVsKalshi}pp (Brier=${calibrationV11.overall.brierVsKalshi}) -> v1.2 MAE=${calibrationV12.overall.maeVsKalshi}pp (Brier=${calibrationV12.overall.brierVsKalshi})`
    );
    for (const cat of dataset.categories) {
      const c10 = calibrationV10.byCategory[cat.id];
      const c11 = calibrationV11.byCategory[cat.id];
      const c12 = calibrationV12.byCategory[cat.id];
      console.log(
        `  ${cat.shortName.padEnd(16)}: v1.0 ${String(c10.maeVsKalshi).padStart(5)}pp (${c10.brierVsKalshi}) -> v1.1 ${String(c11.maeVsKalshi).padStart(5)}pp (${c11.brierVsKalshi}) -> v1.2 ${String(c12.maeVsKalshi).padStart(5)}pp (${c12.brierVsKalshi})`
      );
    }
  }

  console.log(`\nSaved ${path.relative(ROOT, v12PublicPath)} (kept sweep_v1_0.json & sweep_v1_1.json intact)`);
  console.log(
    `Model: ${SWEEP_MODEL} | Runs: ${NUM_RUNS} | Tokens: ${totalInputTokens.toLocaleString()} in + ${totalOutputTokens.toLocaleString()} out = ${(totalInputTokens + totalOutputTokens).toLocaleString()} | Total Cost: $${totalCostUsd.toFixed(5)} ($${(totalCostUsd / NUM_RUNS).toFixed(5)}/run)`
  );
}

main().catch((err) => {
  console.error('v1.2 Monte Carlo sweep failed:', err);
  process.exit(1);
});
