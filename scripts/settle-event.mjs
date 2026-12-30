#!/usr/bin/env node
/**
 * Real-World Settlement & Calibration Grader (`npm run settle:event -- --event <id> --results <path>`)
 *
 * Ingests official post-ceremony winners (or nominated slates for `nomination_slate`)
 * and grades the immutable SHA-256 locked forecast against Kalshi and Polymarket:
 * - Realized Brier Score (Swarm vs. Kalshi vs. Polymarket)
 * - Realized Log Loss (Swarm vs. Kalshi vs. Polymarket)
 * - Contrarian Hit Rate (>=5pp edges vs. Kalshi)
 * - Simulated Paper-Trade P&L (flat-unit + quarter-Kelly theoretical return on >=5pp edges;
 *   explicitly labeled `paperBacktestOnly: true`)
 *
 * Updates `public/data/season-ledger.json` so the frontend 2027 Calibration Scoreboard
 * refreshes automatically.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_EVENT_ID } from '../events/registry.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LOCKS_DIR = path.join(ROOT, 'public', 'data', 'locks');
const LEDGER_PATH = path.join(ROOT, 'public', 'data', 'season-ledger.json');
const BENCH_DIR = path.join(ROOT, 'benchmarks');

const LOG_EPS = 1e-4;
const CONTRARIAN_EDGE_THRESHOLD = 0.05; // 5 percentage points

function parseCliArgs(argv) {
  let eventId = DEFAULT_EVENT_ID;
  let resultsPath = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--event' && argv[i + 1]) {
      eventId = argv[++i];
    } else if (arg.startsWith('--event=')) {
      eventId = arg.split('=')[1];
    } else if (arg === '--results' && argv[i + 1]) {
      resultsPath = path.resolve(ROOT, argv[++i]);
    } else if (arg.startsWith('--results=')) {
      resultsPath = path.resolve(ROOT, arg.split('=')[1]);
    }
  }
  if (!resultsPath) {
    throw new Error('Missing required --results <path> JSON file containing official winners/nominees.');
  }
  return { eventId, resultsPath };
}

function clampProb(p) {
  return Math.max(LOG_EPS, Math.min(1 - LOG_EPS, p));
}

function binaryLogLoss(p, y) {
  const cp = clampProb(p);
  return -(y * Math.log(cp) + (1 - y) * Math.log(1 - cp));
}

function resolveGroundTruthPath(eventId) {
  if (eventId === 'golden-globes-2027') {
    return path.join(BENCH_DIR, 'globes-2027-ground-truth.json');
  }
  return path.join(BENCH_DIR, `${eventId}-ground-truth.json`);
}

function loadMarketPrices(eventId, lockReceipt) {
  const gtPath = resolveGroundTruthPath(eventId);
  if (fs.existsSync(gtPath)) {
    const gt = JSON.parse(fs.readFileSync(gtPath, 'utf8'));
    const map = {};
    for (const cat of gt.categories || []) {
      map[cat.id] = Object.fromEntries(
        (cat.nominees || []).map((n) => [
          n.id,
          {
            kalshiPct: typeof n.kalshi === 'number' ? n.kalshi : null,
            polymarketPct: typeof n.polymarket === 'number' ? n.polymarket : null,
          },
        ])
      );
    }
    return map;
  }
  return lockReceipt.preLockMarketQuotes || {};
}

function avg(arr) {
  if (!arr.length) return null;
  return Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(4));
}

function main() {
  const { eventId, resultsPath } = parseCliArgs(process.argv.slice(2));
  const lockPath = path.join(LOCKS_DIR, `${eventId}-lock.json`);
  if (!fs.existsSync(lockPath)) {
    throw new Error(
      `Lock receipt not found at ${path.relative(ROOT, lockPath)}. Run npm run lock:event -- --event ${eventId} first.`
    );
  }
  if (!fs.existsSync(resultsPath)) {
    throw new Error(`Results file not found: ${resultsPath}`);
  }

  const lockReceipt = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  const resultsRaw = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
  const winnersMap = resultsRaw.winners || resultsRaw.results || resultsRaw;
  const marketPrices = loadMarketPrices(eventId, lockReceipt);

  const perCategory = {};
  const swarmBriers = [];
  const kalshiBriers = [];
  const polyBriers = [];
  const swarmLogLosses = [];
  const kalshiLogLosses = [];
  const polyLogLosses = [];

  let contrarianTotal = 0;
  let contrarianWins = 0;
  let flatUnitPnl = 0;
  let flatUnitStaked = 0;
  let qKellyPnl = 0;
  let qKellyStaked = 0;
  let tradesCount = 0;

  for (const [catId, probsPct] of Object.entries(lockReceipt.lockedProbabilities)) {
    const official = winnersMap[catId];
    if (official === undefined || official === null) continue;

    const winningSet = new Set(Array.isArray(official) ? official : [official]);
    const catMarket = marketPrices[catId] || {};
    const nomineeIds = Object.keys(probsPct);

    const catSwarmB = [];
    const catKalshiB = [];
    const catPolyB = [];
    const catSwarmLL = [];
    const catKalshiLL = [];
    const catPolyLL = [];
    const catTrades = [];

    for (const nomId of nomineeIds) {
      const y = winningSet.has(nomId) ? 1 : 0;
      const swarmP = Number(probsPct[nomId] ?? 0) / 100;
      const kPct = catMarket[nomId]?.kalshiPct;
      const pPct = catMarket[nomId]?.polymarketPct;

      const sBrier = (swarmP - y) ** 2;
      const sLL = binaryLogLoss(swarmP, y);
      catSwarmB.push(sBrier);
      catSwarmLL.push(sLL);
      swarmBriers.push(sBrier);
      swarmLogLosses.push(sLL);

      if (typeof kPct === 'number') {
        const kalshiP = kPct / 100;
        const kBrier = (kalshiP - y) ** 2;
        const kLL = binaryLogLoss(kalshiP, y);
        catKalshiB.push(kBrier);
        catKalshiLL.push(kLL);
        kalshiBriers.push(kBrier);
        kalshiLogLosses.push(kLL);

        // Contrarian Edge (>= 5pp divergence vs. pre-lock Kalshi mid-price)
        const edge = swarmP - kalshiP;
        if (Math.abs(edge) >= CONTRARIAN_EDGE_THRESHOLD) {
          contrarianTotal += 1;
          const isYesSide = edge > 0;
          const hit = (isYesSide && y === 1) || (!isYesSide && y === 0);
          if (hit) contrarianWins += 1;

          // Paper-trade backtest: buy YES at kalshiP if edge > 0, else buy NO at (1 - kalshiP)
          const entryPrice = clampProb(isYesSide ? kalshiP : 1 - kalshiP);
          const modelWinP = clampProb(isYesSide ? swarmP : 1 - swarmP);
          const netOdds = (1 - entryPrice) / entryPrice;
          const fullKelly = Math.max(0, (modelWinP * netOdds - (1 - modelWinP)) / netOdds);
          const qKellyStake = Math.min(0.25, fullKelly * 0.25);

          // Flat 1-unit stake
          const flatPnl = hit ? (1 - entryPrice) / entryPrice : -1;
          flatUnitPnl += flatPnl;
          flatUnitStaked += 1;

          // Quarter-Kelly stake
          const qkPnl = hit ? qKellyStake * netOdds : -qKellyStake;
          qKellyPnl += qkPnl;
          qKellyStaked += qKellyStake;
          tradesCount += 1;

          catTrades.push({
            nomineeId: nomId,
            side: isYesSide ? 'YES' : 'NO',
            swarmPct: Number((swarmP * 100).toFixed(1)),
            kalshiPct: kPct,
            edgePp: Number((edge * 100).toFixed(1)),
            outcomeHit: hit,
            flatUnitPnl: Number(flatPnl.toFixed(4)),
            quarterKellyStake: Number(qKellyStake.toFixed(4)),
            quarterKellyPnl: Number(qkPnl.toFixed(4)),
          });
        }
      }

      if (typeof pPct === 'number') {
        const polyP = pPct / 100;
        const pBrier = (polyP - y) ** 2;
        const pLL = binaryLogLoss(polyP, y);
        catPolyB.push(pBrier);
        catPolyLL.push(pLL);
        polyBriers.push(pBrier);
        polyLogLosses.push(pLL);
      }
    }

    perCategory[catId] = {
      officialWinners: [...winningSet],
      realizedBrier: {
        swarm: avg(catSwarmB),
        kalshi: avg(catKalshiB),
        polymarket: avg(catPolyB),
      },
      realizedLogLoss: {
        swarm: avg(catSwarmLL),
        kalshi: avg(catKalshiLL),
        polymarket: avg(catPolyLL),
      },
      paperTrades: catTrades,
    };
  }

  const eventSettlement = {
    settledAtUtc: new Date().toISOString(),
    settledMarketsCount: Object.keys(perCategory).length,
    realizedBrier: {
      swarm: avg(swarmBriers),
      kalshi: avg(kalshiBriers),
      polymarket: avg(polyBriers),
    },
    realizedLogLoss: {
      swarm: avg(swarmLogLosses),
      kalshi: avg(kalshiLogLosses),
      polymarket: avg(polyLogLosses),
    },
    contrarianEdges: {
      total: contrarianTotal,
      wins: contrarianWins,
      hitRatePct:
        contrarianTotal > 0 ? Number(((contrarianWins / contrarianTotal) * 100).toFixed(1)) : null,
    },
    paperTradeBacktest: {
      paperBacktestOnly: true,
      tradesCount,
      flatUnitStaked: Number(flatUnitStaked.toFixed(4)),
      flatUnitPnl: Number(flatUnitPnl.toFixed(4)),
      flatUnitRoiPct:
        flatUnitStaked > 0 ? Number(((flatUnitPnl / flatUnitStaked) * 100).toFixed(2)) : null,
      quarterKellyStaked: Number(qKellyStaked.toFixed(4)),
      quarterKellyPnl: Number(qKellyPnl.toFixed(4)),
      quarterKellyRoiPct:
        qKellyStaked > 0 ? Number(((qKellyPnl / qKellyStaked) * 100).toFixed(2)) : null,
    },
    perCategory,
  };

  const ledger = fs.existsSync(LEDGER_PATH)
    ? JSON.parse(fs.readFileSync(LEDGER_PATH, 'utf8'))
    : { schemaVersion: '1.0.0', season: '2027-Q1', targetSettledMarkets: 100, events: {}, cumulative: {} };

  ledger.events[eventId] = {
    ...(ledger.events[eventId] || {}),
    eventId,
    status: 'SETTLED',
    settlement: eventSettlement,
  };

  // Recompute market-weighted cumulative metrics across all settled events
  const settledEvents = Object.values(ledger.events).filter((e) => e.status === 'SETTLED' && e.settlement);

  function weightedAvg(entries) {
    let weightedSum = 0;
    let totalWeight = 0;
    for (const { value, weight } of entries) {
      if (typeof value === 'number' && Number.isFinite(value) && weight > 0) {
        weightedSum += value * weight;
        totalWeight += weight;
      }
    }
    return totalWeight > 0 ? Number((weightedSum / totalWeight).toFixed(4)) : null;
  }

  const eventWeight = (e) =>
    e.settlement.settledMarketsCount || Object.keys(e.settlement.perCategory || {}).length || 1;

  const cumSwarmB = settledEvents.map((e) => ({
    value: e.settlement.realizedBrier.swarm,
    weight: eventWeight(e),
  }));
  const cumKalshiB = settledEvents.map((e) => ({
    value: e.settlement.realizedBrier.kalshi,
    weight: eventWeight(e),
  }));
  const cumPolyB = settledEvents.map((e) => ({
    value: e.settlement.realizedBrier.polymarket,
    weight: eventWeight(e),
  }));
  const cumSwarmLL = settledEvents.map((e) => ({
    value: e.settlement.realizedLogLoss.swarm,
    weight: eventWeight(e),
  }));
  const cumKalshiLL = settledEvents.map((e) => ({
    value: e.settlement.realizedLogLoss.kalshi,
    weight: eventWeight(e),
  }));
  const cumPolyLL = settledEvents.map((e) => ({
    value: e.settlement.realizedLogLoss.polymarket,
    weight: eventWeight(e),
  }));

  const totalContrarian = settledEvents.reduce((a, e) => a + (e.settlement.contrarianEdges.total || 0), 0);
  const totalContrarianWins = settledEvents.reduce((a, e) => a + (e.settlement.contrarianEdges.wins || 0), 0);
  const totalFlatPnl = settledEvents.reduce((a, e) => a + (e.settlement.paperTradeBacktest.flatUnitPnl || 0), 0);
  const totalFlatStaked = settledEvents.reduce((a, e) => a + (e.settlement.paperTradeBacktest.flatUnitStaked || 0), 0);
  const totalQkPnl = settledEvents.reduce((a, e) => a + (e.settlement.paperTradeBacktest.quarterKellyPnl || 0), 0);
  const totalQkStaked = settledEvents.reduce((a, e) => a + (e.settlement.paperTradeBacktest.quarterKellyStaked || 0), 0);
  const totalTrades = settledEvents.reduce((a, e) => a + (e.settlement.paperTradeBacktest.tradesCount || 0), 0);

  ledger.cumulative = {
    ...(ledger.cumulative || {}),
    settledEventsCount: settledEvents.length,
    settledMarketsCount: settledEvents.reduce((a, e) => a + (e.settlement.settledMarketsCount || 0), 0),
    realizedBrier: {
      swarm: weightedAvg(cumSwarmB),
      kalshi: weightedAvg(cumKalshiB),
      polymarket: weightedAvg(cumPolyB),
    },
    realizedLogLoss: {
      swarm: weightedAvg(cumSwarmLL),
      kalshi: weightedAvg(cumKalshiLL),
      polymarket: weightedAvg(cumPolyLL),
    },
    contrarianEdges: {
      total: totalContrarian,
      wins: totalContrarianWins,
      hitRatePct:
        totalContrarian > 0 ? Number(((totalContrarianWins / totalContrarian) * 100).toFixed(1)) : null,
    },
    paperTradeBacktest: {
      paperBacktestOnly: true,
      tradesCount: totalTrades,
      flatUnitPnl: Number(totalFlatPnl.toFixed(4)),
      flatUnitRoiPct:
        totalFlatStaked > 0 ? Number(((totalFlatPnl / totalFlatStaked) * 100).toFixed(2)) : null,
      quarterKellyPnl: Number(totalQkPnl.toFixed(4)),
      quarterKellyRoiPct:
        totalQkStaked > 0 ? Number(((totalQkPnl / totalQkStaked) * 100).toFixed(2)) : null,
    },
  };
  ledger.updatedAtUtc = new Date().toISOString();

  fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2) + '\n', 'utf8');

  console.log(`✓ Settled ${eventId} (${eventSettlement.settledMarketsCount} markets)`);
  console.log(
    `  Realized Brier  | Swarm=${eventSettlement.realizedBrier.swarm} | Kalshi=${eventSettlement.realizedBrier.kalshi} | Polymarket=${eventSettlement.realizedBrier.polymarket}`
  );
  console.log(
    `  Realized LogLoss| Swarm=${eventSettlement.realizedLogLoss.swarm} | Kalshi=${eventSettlement.realizedLogLoss.kalshi} | Polymarket=${eventSettlement.realizedLogLoss.polymarket}`
  );
  console.log(
    `  Contrarian >=5pp| ${contrarianWins}/${contrarianTotal} (${eventSettlement.contrarianEdges.hitRatePct ?? 'N/A'}%)`
  );
  console.log(
    `  Paper Backtest  | Flat ROI=${eventSettlement.paperTradeBacktest.flatUnitRoiPct ?? 'N/A'}% | 1/4-Kelly ROI=${eventSettlement.paperTradeBacktest.quarterKellyRoiPct ?? 'N/A'}% (${tradesCount} trades)`
  );
}

main();
