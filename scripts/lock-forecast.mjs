#!/usr/bin/env node
/**
 * Immutable Pre-Lock Forecast Receipt Generator (`npm run lock:event -- --event <id>`)
 *
 * Reads an event's final N=100 sweep JSON, computes a deterministic SHA-256 hash over
 * the canonicalized locked probability matrix + git commit SHA + UTC timestamp, writes
 * an immutable lock receipt to `public/data/locks/<event-id>-lock.json`, and updates
 * `public/data/season-ledger.json`.
 *
 * FIREWALL POLICY:
 * - Pre-lock Kalshi/Polymarket snapshots live strictly inside `benchmarks/<event-id>-ground-truth.json`.
 * - NEVER mutates `benchmarks/globes-2027-ground-truth.json` (read-only locked).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_EVENT_ID,
  SEASON_2027_TIMELINE,
  getEventPlugin,
} from '../events/registry.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LOCKS_DIR = path.join(ROOT, 'public', 'data', 'locks');
const LEDGER_PATH = path.join(ROOT, 'public', 'data', 'season-ledger.json');
const BENCH_DIR = path.join(ROOT, 'benchmarks');

function parseCliArgs(argv) {
  let eventId = DEFAULT_EVENT_ID;
  let sweepPath = null;
  let marketSnapshotPath = null;
  let timestampUtc = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--event' && argv[i + 1]) {
      eventId = argv[++i];
    } else if (arg.startsWith('--event=')) {
      eventId = arg.split('=')[1];
    } else if (arg === '--sweep' && argv[i + 1]) {
      sweepPath = path.resolve(ROOT, argv[++i]);
    } else if (arg.startsWith('--sweep=')) {
      sweepPath = path.resolve(ROOT, arg.split('=')[1]);
    } else if (arg === '--market-snapshot' && argv[i + 1]) {
      marketSnapshotPath = path.resolve(ROOT, argv[++i]);
    } else if (arg.startsWith('--market-snapshot=')) {
      marketSnapshotPath = path.resolve(ROOT, arg.split('=')[1]);
    } else if (arg === '--timestamp' && argv[i + 1]) {
      timestampUtc = argv[++i];
    } else if (arg.startsWith('--timestamp=')) {
      timestampUtc = arg.split('=')[1];
    }
  }
  return { eventId, sweepPath, marketSnapshotPath, timestampUtc };
}

function getGitCommitSha() {
  try {
    return execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, canonicalize(value[k])])
    );
  }
  return value;
}

function resolveGroundTruthPath(eventId) {
  if (eventId === 'golden-globes-2027') {
    return path.join(BENCH_DIR, 'globes-2027-ground-truth.json');
  }
  return path.join(BENCH_DIR, `${eventId}-ground-truth.json`);
}

function extractMarketSnapshotFromGroundTruth(gtData) {
  const byCategory = {};
  for (const cat of gtData.categories || []) {
    byCategory[cat.id] = {
      shortName: cat.shortName || cat.name || cat.id,
      nominees: Object.fromEntries(
        (cat.nominees || []).map((n) => [
          n.id,
          {
            name: n.name,
            kalshiPct: typeof n.kalshi === 'number' ? n.kalshi : null,
            polymarketPct: typeof n.polymarket === 'number' ? n.polymarket : null,
          },
        ])
      ),
    };
  }
  return {
    vintage: gtData.event?.marketSnapshotVintage || new Date().toISOString().slice(0, 10),
    byCategory,
  };
}

function main() {
  const { eventId, sweepPath: cliSweep, marketSnapshotPath, timestampUtc } = parseCliArgs(
    process.argv.slice(2)
  );
  const plugin = getEventPlugin(eventId);
  const manifest = plugin.manifest;

  const resolvedSweepPath =
    cliSweep ||
    (manifest.sweepPath
      ? path.resolve(ROOT, manifest.sweepPath)
      : path.join(ROOT, 'public', 'data', `sweep_${eventId}_n100.json`));

  if (!fs.existsSync(resolvedSweepPath)) {
    throw new Error(
      `Sweep JSON not found at ${path.relative(ROOT, resolvedSweepPath)}. Pass --sweep <path> or run a sweep first.`
    );
  }

  const sweep = JSON.parse(fs.readFileSync(resolvedSweepPath, 'utf8'));
  const gitCommitSha = getGitCommitSha();
  const lockedAtUtc = timestampUtc || sweep.generatedAt || new Date().toISOString();

  // Build canonical locked probability matrix
  const lockedProbabilities = {};
  const categoryMeta = {};
  for (const cat of plugin.categories.categories) {
    const catSweep = sweep.categories?.[cat.id];
    if (!catSweep || !catSweep.winPct) {
      throw new Error(`Sweep JSON is missing categories.${cat.id}.winPct`);
    }
    lockedProbabilities[cat.id] = Object.fromEntries(
      cat.nominees.map((nom) => [nom.id, Number(catSweep.winPct[nom.id] ?? 0)])
    );
    categoryMeta[cat.id] = {
      name: cat.name,
      shortName: cat.shortName,
      votingSystem: cat.votingSystem || manifest.votingSystem,
      nominationSlots: cat.nominationSlots || null,
      nominees: cat.nominees.map((n) => ({
        id: n.id,
        name: n.name,
        film: n.film || n.work || n.name,
      })),
    };
  }

  // Deterministic SHA-256 over canonical probability matrix + git SHA + UTC lock timestamp
  const hashPayload = canonicalize({
    eventId,
    simVersion: sweep.simVersion || manifest.activeVersion || '1.0.0',
    model: sweep.model || 'unknown',
    runs: sweep.runs || 0,
    lockedAtUtc,
    gitCommitSha,
    lockedProbabilities,
  });
  const sha256 = crypto
    .createHash('sha256')
    .update(JSON.stringify(hashPayload))
    .digest('hex');

  // Read or record pre-lock market snapshot strictly inside benchmarks/ (never mutating globes-2027-ground-truth.json)
  const gtPath = resolveGroundTruthPath(eventId);
  let preLockMarkets = null;
  if (marketSnapshotPath && eventId !== 'golden-globes-2027') {
    const snapRaw = JSON.parse(fs.readFileSync(marketSnapshotPath, 'utf8'));
    fs.mkdirSync(BENCH_DIR, { recursive: true });
    fs.writeFileSync(
      gtPath,
      JSON.stringify(
        {
          schemaVersion: '1.0.0',
          firewallPolicy:
            'STRICTLY POST-RUN BENCHMARK ONLY. NEVER import, read, or reference this file from shared/, events/, src/, or scripts/run-sweep.mjs.',
          event: {
            id: eventId,
            name: manifest.title,
            ballotLockUtc: manifest.ballotLockUtc,
            settlementUtc: manifest.settlementUtc,
            marketSnapshotVintage: lockedAtUtc,
          },
          ...snapRaw,
        },
        null,
        2
      ) + '\n',
      'utf8'
    );
    preLockMarkets = extractMarketSnapshotFromGroundTruth(snapRaw);
  } else if (fs.existsSync(gtPath)) {
    const gtData = JSON.parse(fs.readFileSync(gtPath, 'utf8'));
    preLockMarkets = extractMarketSnapshotFromGroundTruth(gtData);
  }

  // Build public lock receipt (includes pre-lock public calibration snapshot for the Scoreboard UI)
  const lockReceipt = {
    schemaVersion: '1.0.0',
    eventId,
    title: manifest.title,
    shortLabel: manifest.shortLabel,
    votingSystem: manifest.votingSystem,
    status: 'LOCKED',
    simVersion: sweep.simVersion || manifest.activeVersion || '1.0.0',
    model: sweep.model,
    runs: sweep.runs,
    scenarioId: sweep.scenarioId || 'baseline-consensus',
    ballotLockUtc: manifest.ballotLockUtc,
    settlementUtc: manifest.settlementUtc,
    lockedAtUtc,
    gitCommitSha,
    sourceSweepPath: path.relative(ROOT, resolvedSweepPath),
    sha256,
    preLockCalibration: sweep.calibration?.overall || null,
    lockedProbabilities,
    preLockMarketQuotes: preLockMarkets?.byCategory || null,
    categoryMeta,
  };

  fs.mkdirSync(LOCKS_DIR, { recursive: true });
  const lockFilePath = path.join(LOCKS_DIR, `${eventId}-lock.json`);
  fs.writeFileSync(lockFilePath, JSON.stringify(lockReceipt, null, 2) + '\n', 'utf8');

  // Load or initialize season-ledger.json
  let ledger = fs.existsSync(LEDGER_PATH)
    ? JSON.parse(fs.readFileSync(LEDGER_PATH, 'utf8'))
    : {
        schemaVersion: '1.0.0',
        season: '2027-Q1',
        targetSettledMarkets: 100,
        updatedAtUtc: new Date().toISOString(),
        cumulative: {
          settledEventsCount: 0,
          lockedEventsCount: 0,
          settledMarketsCount: 0,
          lockedMarketsCount: 0,
          realizedBrier: { swarm: null, kalshi: null, polymarket: null },
          realizedLogLoss: { swarm: null, kalshi: null, polymarket: null },
          contrarianEdges: { total: 0, wins: 0, hitRatePct: null },
          paperTradeBacktest: {
            paperBacktestOnly: true,
            flatUnitRoiPct: null,
            flatUnitPnl: 0,
            quarterKellyRoiPct: null,
            quarterKellyPnl: 0,
            tradesCount: 0,
          },
        },
        events: {},
      };

  // Ensure all timeline events are represented in ledger.events
  for (const ev of SEASON_2027_TIMELINE) {
    if (!ledger.events[ev.id]) {
      ledger.events[ev.id] = {
        eventId: ev.id,
        title: ev.title,
        shortLabel: ev.shortLabel,
        votingSystem: ev.votingSystem,
        ballotLockUtc: ev.ballotLockUtc,
        settlementUtc: ev.settlementUtc,
        status: ev.status,
        marketCount: ev.marketCount || 0,
        lockReceiptPath: null,
        lockSha256: null,
        lockedAtUtc: null,
        gitCommitSha: null,
        preLockCalibration: null,
        settlement: null,
      };
    }
  }

  const prevEventEntry = ledger.events[eventId] || {};
  ledger.events[eventId] = {
    ...prevEventEntry,
    eventId,
    title: manifest.title,
    shortLabel: manifest.shortLabel,
    votingSystem: manifest.votingSystem,
    ballotLockUtc: manifest.ballotLockUtc,
    settlementUtc: manifest.settlementUtc,
    status: prevEventEntry.status === 'SETTLED' ? 'SETTLED' : 'LOCKED',
    marketCount: Object.keys(lockedProbabilities).length,
    lockReceiptPath: `data/locks/${eventId}-lock.json`,
    lockSha256: sha256,
    lockedAtUtc,
    gitCommitSha,
    simVersion: lockReceipt.simVersion,
    model: lockReceipt.model,
    runs: lockReceipt.runs,
    preLockCalibration: lockReceipt.preLockCalibration,
  };

  // Recompute locked counts
  const allEntries = Object.values(ledger.events);
  ledger.cumulative.lockedEventsCount = allEntries.filter(
    (e) => e.status === 'LOCKED' || e.status === 'SETTLED'
  ).length;
  ledger.cumulative.lockedMarketsCount = allEntries
    .filter((e) => e.status === 'LOCKED' || e.status === 'SETTLED')
    .reduce((acc, e) => acc + (e.marketCount || 0), 0);
  ledger.updatedAtUtc = new Date().toISOString();

  fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2) + '\n', 'utf8');

  console.log(`✓ Locked forecast for ${eventId} (v${lockReceipt.simVersion}, N=${lockReceipt.runs})`);
  console.log(`  SHA-256 : ${sha256}`);
  console.log(`  Commit  : ${gitCommitSha}`);
  console.log(`  Locked  : ${lockedAtUtc}`);
  console.log(`  Receipt : ${path.relative(ROOT, lockFilePath)}`);
  console.log(`  Ledger  : ${path.relative(ROOT, LEDGER_PATH)}`);
}

main();
