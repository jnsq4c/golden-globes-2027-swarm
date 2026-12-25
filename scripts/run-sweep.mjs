#!/usr/bin/env node
/**
 * De-Biased Monte Carlo Benchmark Harness (Pattern 2 of scaffold-swarm-sim)
 *
 * Runs N = 20 concurrent seeds on gemini-3.5-flash-lite across all 7 core film races
 * (6 marquee categories, 42 nominees) with neutral, non-leading prompts (ZERO market odds),
 * tracks exact token counts & USD cost, writes benchmarks/sweep-results.json, and prints
 * a full Swarm % vs. Kalshi % vs. Polymarket % divergence table.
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

async function runSingleSeed(ai, dataset, baselineScenario, seedIndex) {
  const seed = 9100 + seedIndex * 43;
  // Slightly vary strategic consolidation rate across the research-specified [0.25, 0.50, 0.75] grid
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
  });
  const seedPrompt = `${basePrompt}\n\nSimulation Seed #${seedIndex + 1} (Independent Monte Carlo sample with strategic consolidation prior=${consolidationRate}). Capture realistic ballot-box uncertainty and plausible regional momentum shifts across the 9 journalist blocs without repeating generic consensus.`;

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
  });

  console.log(
    `  [seed ${String(seedIndex + 1).padStart(2, '0')}/${NUM_RUNS}] consol=${consolidationRate.toFixed(2)} | Drama=${evalRes.winners['picture-drama']} | M/C=${evalRes.winners['picture-comedy']} | Dir=${evalRes.winners['director']} | tokens=${res.usage.inputTokens}+${res.usage.outputTokens} ($${res.usage.estimatedCostUsd.toFixed(5)})`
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

  console.log(
    `Starting N=${NUM_RUNS} De-Biased Monte Carlo Sweep on ${SWEEP_MODEL} (concurrency=${CONCURRENCY})...\n`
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
  const markdownRows = [];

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

    // Sort by Swarm Win % desc then Kalshi % desc for clean table output
    const sorted = [...cat.nominees].sort(
      (a, b) => winPct[b.id] - winPct[a.id] || b.kalshi - a.kalshi
    );
    for (const nom of sorted) {
      const wp = winPct[nom.id];
      const delta = Number((wp - nom.kalshi).toFixed(1));
      const deltaStr = `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}pp`;
      const polyStr = nom.polymarket === null ? '—' : `${nom.polymarket}%`;
      const isEdge = topEdge && topEdge.nomineeId === nom.id ? ' ★' : '';
      markdownRows.push(
        `| ${cat.shortName} | ${nom.name}${isEdge} | ${wp.toFixed(1)}% | ${avgVoteSharePct[nom.id].toFixed(1)}% | ${nom.kalshi}% | ${polyStr} | ${deltaStr} |`
      );
    }
  }

  // Collect sharpest private ballot-reasoning quotes across the sweep
  const blocNameMap = Object.fromEntries(dataset.blocs.map((b) => [b.id, b.name]));
  const quotePool = [];
  for (const r of runs.slice(0, 6)) {
    for (const snap of r.blocSnapshots) {
      if (snap.privateSecretBallot && snap.privateSecretBallot.length >= 65) {
        quotePool.push({
          blocId: snap.blocId,
          blocName: blocNameMap[snap.blocId] || snap.blocId,
          category: 'Full Ballot (Private KPMG Confession)',
          quote: snap.privateSecretBallot,
        });
      }
    }
  }

  // Deduplicate by blocId and pick top diverse quotes
  const sharpestPrivateQuotes = [];
  const pickedBlocs = new Set();
  for (const q of quotePool) {
    if (!pickedBlocs.has(q.blocId)) {
      pickedBlocs.add(q.blocId);
      sharpestPrivateQuotes.push(q);
    }
    if (sharpestPrivateQuotes.length >= 6) break;
  }

  const benchmark = {
    generatedAt: new Date().toISOString(),
    model: SWEEP_MODEL,
    runs: NUM_RUNS,
    scenarioId: baselineScenario.id,
    tokenUsage: {
      totalInputTokens,
      totalOutputTokens,
      totalCostUsd: Number(totalCostUsd.toFixed(6)),
      avgCostPerRunUsd: Number((totalCostUsd / NUM_RUNS).toFixed(6)),
    },
    categories: categoriesOut,
    sharpestPrivateQuotes,
  };

  fs.mkdirSync(BENCH_DIR, { recursive: true });
  const outPath = path.join(BENCH_DIR, 'sweep-results.json');
  fs.writeFileSync(outPath, JSON.stringify(benchmark, null, 2) + '\n', 'utf8');

  console.log('\n=== N=20 MONTE CARLO BENCHMARK: SWARM % vs. KALSHI % vs. POLYMARKET % ===');
  console.log(
    '| Category | Contender (★ = #1 Edge) | Swarm Win % | Avg Vote % | Kalshi % | Polymarket % | Edge vs Kalshi |'
  );
  console.log('|---|---|---:|---:|---:|---:|---:|');
  console.log(markdownRows.join('\n'));

  console.log(
    `\nSweep complete! Saved ${path.relative(ROOT, outPath)}`
  );
  console.log(
    `Model: ${SWEEP_MODEL} | Runs: ${NUM_RUNS} | Tokens: ${totalInputTokens.toLocaleString()} in + ${totalOutputTokens.toLocaleString()} out = ${(totalInputTokens + totalOutputTokens).toLocaleString()} | Total Cost: $${totalCostUsd.toFixed(5)} ($${(totalCostUsd / NUM_RUNS).toFixed(5)}/run)`
  );
}

main().catch((err) => {
  console.error('Monte Carlo sweep failed:', err);
  process.exit(1);
});
