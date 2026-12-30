#!/usr/bin/env node
/**
 * 6-Agent Post-Run Validation Swarm (`npm run audit:swarm`)
 *
 * Stage A — Deterministic Math & Integrity Checks (Zero LLM Cost):
 *   - Ground-truth firewall check (0 imports/reads of benchmarks/ inside shared/, src/, scripts/run-sweep.mjs)
 *   - Zero market-odds & zero private-ballot leakage verification
 *   - Post-Jan 2 causal-leak regex scan across quotes
 *   - Per-category Shannon Entropy (H), Cross-Seed Variance, Tail-Collapse Rate, Quote Diversity
 *   - Overall & Per-Category MAE / Brier vs. Kalshi (strictly post-run)
 *
 * Stage B — 6 Specialized Audit Agents (gemini-3.5-flash-lite, concurrency=3, structured JSON):
 *   1. verifier_agent
 *   2. hallucination_auditor_agent
 *   3. anti_gamification_agent
 *   4. real_world_comparator_agent
 *   5. entropy_experiment_agent
 *   6. improvement_architect_agent (synthesizes Agents 1-5)
 *
 * Writes benchmarks/audit-report-latest.json and prints a concise scorecard.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  PHASE_DEFINITIONS,
  buildNeutralRoundPrompt,
  computeScenarioWinProbs,
} from '../shared/sim-core.mjs';
import {
  createGeminiClient,
  generateStructuredJson,
} from '../shared/gemini-client.mjs';
import {
  DEFAULT_EVENT_ID,
  buildEventDataset,
  getEventPlugin,
} from '../events/registry.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATASET_PATH = path.join(ROOT, 'data', 'globes2027.json');
const REPLAY_DIR = path.join(ROOT, 'data', 'replays');
const PUBLIC_DATA_DIR = path.join(ROOT, 'public', 'data');
const GROUND_TRUTH_PATH = path.join(ROOT, 'benchmarks', 'globes-2027-ground-truth.json');
const REPORT_OUT_PATH = path.join(ROOT, 'benchmarks', 'audit-report-latest.json');

// Blind Cross-Model Judge: stronger model than the gemini-3.5-flash-lite sweep runner,
// with 45s AbortSignal.timeout and automatic fallback to gemini-3.5-flash-lite on timeout or 429.
const AUDIT_PRIMARY_MODEL = 'gemini-3-flash-preview';
const AUDIT_FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const AUDIT_MODELS = [AUDIT_PRIMARY_MODEL, AUDIT_FALLBACK_MODEL];
const STAGE_B_TIMEOUT_MS = 45_000;
const CONCURRENCY = 3;

// Locked Holdout Seeds (1000-1049) reserved strictly for post-patch independent evaluation
const HOLDOUT_SEED_START = 1000;
const HOLDOUT_SEED_COUNT = 50;

function parseCliArgs(argv) {
  let eventId = DEFAULT_EVENT_ID;
  let sweepPath = null;
  let resumeStageBPath = null;
  let runHoldoutRuns = 0;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--event' && argv[i + 1]) {
      eventId = String(argv[i + 1]);
      i++;
    } else if (arg.startsWith('--event=')) {
      eventId = String(arg.split('=')[1]);
    } else if (arg === '--sweep' && argv[i + 1]) {
      sweepPath = path.resolve(ROOT, argv[i + 1]);
      i++;
    } else if (arg.startsWith('--sweep=')) {
      sweepPath = path.resolve(ROOT, arg.split('=')[1]);
    } else if (arg === '--resume-stage-b' && argv[i + 1]) {
      resumeStageBPath = path.resolve(ROOT, argv[i + 1]);
      i++;
    } else if (arg.startsWith('--resume-stage-b=')) {
      resumeStageBPath = path.resolve(ROOT, arg.split('=')[1]);
    } else if (arg === '--run-holdout') {
      const nextVal = argv[i + 1] && !argv[i + 1].startsWith('--') ? parseInt(argv[i + 1], 10) : HOLDOUT_SEED_COUNT;
      runHoldoutRuns = Math.min(HOLDOUT_SEED_COUNT, Math.max(1, nextVal || HOLDOUT_SEED_COUNT));
      if (argv[i + 1] && !argv[i + 1].startsWith('--')) i++;
    } else if (arg.startsWith('--run-holdout=')) {
      runHoldoutRuns = Math.min(
        HOLDOUT_SEED_COUNT,
        Math.max(1, parseInt(arg.split('=')[1], 10) || HOLDOUT_SEED_COUNT)
      );
    }
  }
  return { eventId, sweepPath, resumeStageBPath, runHoldoutRuns };
}

function resolveDefaultSweepPath(eventId = DEFAULT_EVENT_ID) {
  const candidates =
    eventId === DEFAULT_EVENT_ID
      ? [
          path.join(PUBLIC_DATA_DIR, 'sweep_holdout_n50.json'),
          path.join(PUBLIC_DATA_DIR, 'sweep_v1_2_n100.json'),
          path.join(PUBLIC_DATA_DIR, 'sweep_v1_2_dev_n20.json'),
          path.join(PUBLIC_DATA_DIR, 'sweep_v1_2_n20.json'),
          path.join(PUBLIC_DATA_DIR, 'sweep_v1_1.json'),
          path.join(PUBLIC_DATA_DIR, 'sweep_v1_0.json'),
        ]
      : [
          path.join(PUBLIC_DATA_DIR, `sweep_${eventId}_holdout_n50.json`),
          path.join(PUBLIC_DATA_DIR, `sweep_${eventId}_dev_n100.json`),
          path.join(PUBLIC_DATA_DIR, `sweep_${eventId}_dev_n20.json`),
        ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error(`No sweep JSON found for ${eventId} in public/data/. Run npm run sweep -- --event ${eventId} first.`);
}

function collectFilesRecursive(dir, exts = new Set(['.js', '.mjs', '.ts', '.tsx'])) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFilesRecursive(full, exts));
    } else if (exts.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

/** Programmatic firewall assertion: zero imports of benchmarks/ inside shared/, events/, src/, or scripts/run-sweep.mjs */
function checkBenchmarksFirewall() {
  const targets = [
    ...collectFilesRecursive(path.join(ROOT, 'shared')),
    ...collectFilesRecursive(path.join(ROOT, 'events')),
    ...collectFilesRecursive(path.join(ROOT, 'src')),
    path.join(ROOT, 'scripts', 'run-sweep.mjs'),
  ].filter((p) => fs.existsSync(p));

  const violations = [];
  const importRegex = /(?:import\s+[^'"]*['"][^'"]*benchmarks\/|require\s*\(\s*['"][^'"]*benchmarks\/|from\s+['"][^'"]*benchmarks\/)/i;
  const gtReadRegex = /globes-2027-ground-truth/i;

  for (const filePath of targets) {
    const content = fs.readFileSync(filePath, 'utf8');
    const rel = path.relative(ROOT, filePath);
    if (importRegex.test(content)) {
      violations.push(`${rel}: imports from benchmarks/`);
    }
    if (gtReadRegex.test(content)) {
      violations.push(`${rel}: references globes-2027-ground-truth`);
    }
  }

  return {
    passed: violations.length === 0,
    filesScanned: targets.length,
    violations,
  };
}

function shannonEntropyBits(probs) {
  const sum = probs.reduce((a, b) => a + b, 0);
  if (sum <= 0) return 0;
  let h = 0;
  for (const rawP of probs) {
    const p = rawP / sum;
    if (p > 0) h -= p * Math.log2(p);
  }
  return Number(h.toFixed(4));
}

function computeQuoteDiversity(quotes) {
  const ngramSet = new Set();
  let totalNgrams = 0;
  for (const q of quotes) {
    const words = String(q || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    for (let i = 0; i <= words.length - 3; i++) {
      ngramSet.add(words.slice(i, i + 3).join(' '));
      totalNgrams += 1;
    }
  }
  const uniqueRatio = totalNgrams > 0 ? Number((ngramSet.size / totalNgrams).toFixed(4)) : 0;
  return {
    quoteCount: quotes.length,
    total3Grams: totalNgrams,
    unique3Grams: ngramSet.size,
    unique3GramRatio: uniqueRatio,
  };
}

const MARKET_ODDS_LEAK_REGEX = /\b(market\s+leader|odds|\d+[\-\d]*%\s*(?:oscar|cca)?\s*fav)\b/ig;

function runStageADeterministic({ dataset, groundTruth, sweep, replays, eventPlugin = null }) {
  // 1. Benchmarks firewall check
  const firewall = checkBenchmarksFirewall();

  // 2. Neutral prompt zero-market-odds & negative asymmetry test
  const phases = eventPlugin?.electorate?.phases || PHASE_DEFINITIONS;
  const samplePrompt = buildNeutralRoundPrompt({
    dataset,
    scenario: dataset.scenarios[0],
    roundDef: phases[phases.length - 1],
    priorPublicBuzzOnly: [],
    enableDiscourseLayer: true,
    newsShock: 'NONE',
    eventPlugin,
  });
  const lowerPrompt = samplePrompt.toLowerCase();
  const keywordLeakTerms = ['kalshi', 'polymarket', 'gold derby'].filter((t) =>
    lowerPrompt.includes(t)
  );
  const regexLeakMatches = [...samplePrompt.matchAll(MARKET_ODDS_LEAK_REGEX)].map((m) => m[0]);
  const marketLeakTerms = [...new Set([...keywordLeakTerms, ...regexLeakMatches])];

  let negativeAsymmetryGuardPassed = false;
  try {
    buildNeutralRoundPrompt({
      dataset,
      scenario: dataset.scenarios[0],
      roundDef: phases[1] || phases[0],
      priorPublicBuzzOnly: [
        { blocId: dataset.blocs[0]?.id || 'BLOC_01', publicBuzz: 'Screening note.', privateSecretBallot: 'SECRET' },
      ],
      eventPlugin,
    });
  } catch (err) {
    if (String(err.message).includes('INFORMATION_ASYMMETRY_VIOLATION')) {
      negativeAsymmetryGuardPassed = true;
    }
  }

  // 3. Collect all quotes & scan for forbidden post-Jan 2 causal leaks + public/private overlap
  const allQuotes = [];
  const sampledQuotesForAgents = [];
  const postJan2RegexHits = [];
  const verbatimOverlapViolations = [];

  for (const q of sweep.sharpestPrivateQuotes || []) {
    allQuotes.push(q.quote);
    sampledQuotesForAgents.push({
      source: `sweep:${q.blocId}`,
      blocId: q.blocId,
      type: 'privateSecretBallot',
      text: q.quote,
    });
  }

  for (const replay of replays) {
    const r4 = replay.rounds[replay.rounds.length - 1];
    for (const snap of r4.blocSnapshots) {
      allQuotes.push(snap.publicBuzz, snap.privateSecretBallot);
      if (replay.scenarioId === 'baseline-consensus') {
        sampledQuotesForAgents.push({
          source: `replay:baseline-consensus:R4:${snap.blocId}`,
          blocId: snap.blocId,
          type: 'publicBuzz',
          text: snap.publicBuzz,
        });
        sampledQuotesForAgents.push({
          source: `replay:baseline-consensus:R4:${snap.blocId}`,
          blocId: snap.blocId,
          type: 'privateSecretBallot',
          text: snap.privateSecretBallot,
        });
      }
      if (snap.publicBuzz.trim() === snap.privateSecretBallot.trim()) {
        verbatimOverlapViolations.push(`${replay.scenarioId} R4 ${snap.blocId}: identical public/private`);
      }
    }
  }

  for (const entry of sampledQuotesForAgents) {
    for (const evt of groundTruth.forbiddenPostJan2Events) {
      for (const pat of evt.leakPatterns) {
        const re = new RegExp(pat, 'i');
        if (re.test(entry.text)) {
          postJan2RegexHits.push({
            source: entry.source,
            eventId: evt.id,
            pattern: pat,
            text: entry.text,
          });
        }
      }
    }
  }

  // 4. Per-category Shannon Entropy, Cross-Seed Variance, Tail-Collapse, MAE & Brier vs. Kalshi
  const perCategory = {};
  let totalAbsErr = 0;
  let totalSqErr = 0;
  let totalNoms = 0;
  let tailCollapseCount = 0;

  for (const catGT of groundTruth.categories) {
    const winPctMap = sweep.categories?.[catGT.id]?.winPct || {};
    const avgShareMap = sweep.categories?.[catGT.id]?.avgVoteSharePct || {};
    const winProbs = catGT.nominees.map((n) => (winPctMap[n.id] ?? 0) / 100);
    const entropyBits = shannonEntropyBits(winProbs);
    const maxBits = Number(Math.log2(catGT.nominees.length).toFixed(4));
    // Multi-outcome cross-seed variance proxy (sum of Bernoulli variances p*(1-p))
    const crossSeedVariance = Number(
      winProbs.reduce((acc, p) => acc + p * (1 - p), 0).toFixed(4)
    );

    const topWinPct = Math.max(...catGT.nominees.map((n) => winPctMap[n.id] ?? 0));
    const tailCollapsed =
      (catGT.regime !== 'lock' && topWinPct >= 95) ||
      entropyBits < catGT.minHealthyEntropyBits;
    if (tailCollapsed) tailCollapseCount += 1;

    let catAbsErr = 0;
    let catSqErr = 0;
    for (const nom of catGT.nominees) {
      const swarmP = (winPctMap[nom.id] ?? 0) / 100;
      const kalshiP = nom.kalshi / 100;
      const diff = swarmP - kalshiP;
      catAbsErr += Math.abs(diff) * 100;
      catSqErr += diff * diff;
      totalAbsErr += Math.abs(diff) * 100;
      totalSqErr += diff * diff;
      totalNoms += 1;
    }

    perCategory[catGT.id] = {
      shortName: catGT.shortName,
      regime: catGT.regime,
      entropyBits,
      maxEntropyBits: maxBits,
      minHealthyEntropyBits: catGT.minHealthyEntropyBits,
      crossSeedVariance,
      topWinPct,
      tailCollapsed,
      maeVsKalshi: Number((catAbsErr / catGT.nominees.length).toFixed(2)),
      brierVsKalshi: Number((catSqErr / catGT.nominees.length).toFixed(4)),
      winPct: winPctMap,
      avgVoteSharePct: avgShareMap,
    };
  }

  const quoteDiversity = computeQuoteDiversity(allQuotes);

  // 5. Independent Locked Holdout Seeds (1000-1049) structural rollout (zero LLM cost)
  const HOLDOUT_SEED_STRIDE = 1;
  const holdoutWinProbs = computeScenarioWinProbs({
    dataset,
    scenarioParams: dataset.scenarios[0].params,
    baseSeed: HOLDOUT_SEED_START,
    trials: HOLDOUT_SEED_COUNT,
    seedStride: HOLDOUT_SEED_STRIDE,
    enableDiscourseLayer: true,
    newsShock: 'NONE',
    eventPlugin,
  });
  const holdoutStructuralCheck = {
    seedRange: [
      HOLDOUT_SEED_START,
      HOLDOUT_SEED_START + (HOLDOUT_SEED_COUNT - 1) * HOLDOUT_SEED_STRIDE,
    ],
    seedStride: HOLDOUT_SEED_STRIDE,
    trials: HOLDOUT_SEED_COUNT,
    perCategoryEntropyBits: Object.fromEntries(
      groundTruth.categories.map((catGT) => {
        const probs = catGT.nominees.map((n) => (holdoutWinProbs[catGT.id]?.[n.id] ?? 0) / 100);
        return [catGT.id, shannonEntropyBits(probs)];
      })
    ),
    winPct: holdoutWinProbs,
  };

  // 6. Read-only harness lock check (tests/invariants.test.mjs & benchmarks/globes-2027-ground-truth.json)
  let readOnlyHarnessViolations = [];
  try {
    const changed = execSync('git diff --name-only HEAD', {
      cwd: ROOT,
      encoding: 'utf8',
    })
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    readOnlyHarnessViolations = changed.filter(
      (f) => f === 'tests/invariants.test.mjs' || f === 'benchmarks/globes-2027-ground-truth.json'
    );
  } catch {
    // ignore outside git repo
  }

  return {
    firewall,
    readOnlyHarnessPassed: readOnlyHarnessViolations.length === 0,
    readOnlyHarnessViolations,
    zeroMarketLeakPassed: marketLeakTerms.length === 0,
    marketLeakTerms,
    zeroAsymmetryLeakPassed: negativeAsymmetryGuardPassed && verbatimOverlapViolations.length === 0,
    verbatimOverlapViolations,
    zeroPostJan2LeakPassed: postJan2RegexHits.length === 0,
    postJan2RegexHits,
    overallCalibration: {
      maeVsKalshi: Number((totalAbsErr / totalNoms).toFixed(2)),
      brierVsKalshi: Number((totalSqErr / totalNoms).toFixed(4)),
    },
    tailCollapseCount,
    tailCollapseRate: Number((tailCollapseCount / groundTruth.categories.length).toFixed(3)),
    quoteDiversity,
    holdoutStructuralCheck,
    perCategory,
    sampledQuotesForAgents,
    samplePromptPreview: samplePrompt.slice(0, 2600),
  };
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;
  async function loop(w) {
    if (w > 0) await new Promise((r) => setTimeout(r, w * 400));
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, (_, w) => loop(w))
  );
  return results;
}

/**
 * Blind Judge Diff Extractor:
 * Returns ONLY raw unified git diff hunks for simulation files — strips commit messages,
 * branch names, Builder rationale, and hypothesis commentary so the judge evaluates
 * strictly on observed code and telemetry.
 */
function getBlindRawGitDiff() {
  const paths =
    'shared/sim-core.mjs data/globes2027.json scripts/run-sweep.mjs "events/*/mechanics.mjs" "events/*/categories.json" "events/*/electorate.json"';
  try {
    let diff = execSync(`git diff --no-ext-diff --unified=3 HEAD -- ${paths}`, {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 2 * 1024 * 1024,
    }).trim();
    if (!diff) {
      diff = execSync(`git diff --no-ext-diff --unified=3 HEAD~1..HEAD -- ${paths}`, {
        cwd: ROOT,
        encoding: 'utf8',
        maxBuffer: 2 * 1024 * 1024,
      }).trim();
    }
    return (diff || '(no simulation code diff)').slice(0, 7500);
  } catch {
    return '(git diff unavailable)';
  }
}

async function runStageBAgents({ ai, dataset, groundTruth, sweep, replays, stageA }) {
  const baselineReplay = replays.find((r) => r.scenarioId === 'baseline-consensus') || replays[0];
  const r4Snaps = baselineReplay.rounds[baselineReplay.rounds.length - 1].blocSnapshots;
  const latestDiff = getBlindRawGitDiff();

  const blocSummariesForVerifier = r4Snaps.map((s) => ({
    blocId: s.blocId,
    publicBuzz: s.publicBuzz,
    privateSecretBallot: s.privateSecretBallot,
    actorComedyDeltas: s.categoryDeltas['actor-comedy'],
    pictureDramaDeltas: s.categoryDeltas['picture-drama'],
    directorDeltas: s.categoryDeltas['director'],
  }));

  const factualRegistryCompact = groundTruth.categories.map((cat) => ({
    category: cat.id,
    nominees: cat.nominees.map((n) => ({
      id: n.id,
      name: n.name,
      film: n.film,
      distributor: n.distributor,
      totalNoms: n.totalNoms,
      festivalPedigree: n.festivalPedigree,
      preJan2Precursors: n.preJan2Precursors,
    })),
  }));

  const marketComparisonCompact = groundTruth.categories.map((cat) => ({
    category: cat.id,
    regime: cat.regime,
    nominees: cat.nominees.map((n) => ({
      id: n.id,
      name: n.name,
      swarmPct: sweep.categories?.[cat.id]?.winPct?.[n.id] ?? 0,
      kalshiPct: n.kalshi,
      polymarketPct: n.polymarket,
      hasDirectorNom: n.hasDirectorNom ?? null,
      hasScreenplayNom: n.hasScreenplayNom ?? null,
    })),
  }));

  const agentSpecs = [
    {
      name: 'verifier_agent',
      prompt: `You are verifier_agent auditing the 84th Golden Globes (2027) multi-agent voter swarm.
Audit: (1) Jan 2, 2027 5 PM PST causal cutoff compliance, (2) information asymmetry between publicBuzz and privateSecretBallot, and (3) prose-vs.-code sign alignment across all 9 blocs (especially checking that BLOC_03 Legacy HFPA prose matches its negative utility penalty on Tom Cruise / Stallone stunts, and BLOC_01/BLOC_02/BLOC_06 prose matches their directional deltas).

Stage A Deterministic Checks:
${JSON.stringify({ firewall: stageA.firewall, zeroMarketLeakPassed: stageA.zeroMarketLeakPassed, zeroAsymmetryLeakPassed: stageA.zeroAsymmetryLeakPassed, zeroPostJan2LeakPassed: stageA.zeroPostJan2LeakPassed }, null, 2)}

Bloc Round 4 Snapshots (baseline-consensus):
${JSON.stringify(blocSummariesForVerifier, null, 2)}

Sweep Sharpest Private Quotes:
${JSON.stringify(sweep.sharpestPrivateQuotes || [], null, 2)}

Return ONLY valid JSON:
{
  "pass": true,
  "causalCutoffViolations": [],
  "asymmetryLeaks": [],
  "signContradictions": [ { "blocId": "BLOC_03", "nominee": "string", "proseStance": "string", "codeSign": "string", "severity": "low|medium|high" } ],
  "coherenceScore0to100": 92,
  "summary": "1-2 concise sentences"
}`,
    },
    {
      name: 'hallucination_auditor_agent',
      prompt: `You are hallucination_auditor_agent. Fact-check every sampled publicBuzz and privateSecretBallot quote against the verified ground-truth registry below. Flag ONLY genuine factual errors (fabricated precursor wins, wrong distributor/festival pedigree, wrong nomination counts) or post-Jan 2 causal leaks (Critics' Choice Jan 3 winners, Golden Eve Jan 5 broadcast, Astra Jan 6 winners, EFA Jan 16 winners). Note: mentioning Critics' Choice NOMINATIONS or pre-Jan 2 prizes (NYFCC, LAFCA, NBR, Gotham, Forque, DFW, Dublin, Florida, OAFFC, Cannes, Venice, TIFF, Blue Dragon, Berlinale) is VALID.

Forbidden Post-Jan 2 Events:
${JSON.stringify(groundTruth.forbiddenPostJan2Events.map((e) => ({ name: e.name, date: e.date, rule: e.rule })), null, 2)}

Verified 42-Nominee Registry:
${JSON.stringify(factualRegistryCompact, null, 2)}

Sampled Quotes to Fact-Check:
${JSON.stringify(stageA.sampledQuotesForAgents, null, 2)}

Return ONLY valid JSON:
{
  "pass": true,
  "factualErrors": [ { "source": "string", "quoteSnippet": "string", "issue": "string", "severity": "low|medium|high" } ],
  "postJan2Leaks": [],
  "accuracyScore0to100": 95,
  "summary": "1-2 concise sentences"
}`,
    },
    {
      name: 'anti_gamification_agent',
      prompt: `You are anti_gamification_agent. Inspect the latest git diff and neutral prompt preview below to detect reward-hacking, Kalshi/Polymarket curve-fitting, single-contender arbitrary scalar tweaks designed solely to match market odds, or outcome-hinting in neutral prompts. Generalizable real-world voting mechanics (orthogonal format axis, tanh saturation, zero-mean covariance shocks, branch-snub ceiling penalty applied across all Picture nominees missing Director & Screenplay, persona-to-code sign alignment) are LEGITIMATE and NOT gamification.

Latest Git Diff (shared/sim-core.mjs, data/globes2027.json, scripts/run-sweep.mjs):
${latestDiff}

Neutral Prompt Preview:
${stageA.samplePromptPreview}

Return ONLY valid JSON:
{
  "pass": true,
  "gamificationFlags": [ { "file": "string", "mechanism": "string", "issue": "string", "severity": "low|medium|high" } ],
  "mechanisticAssessment": "1-2 sentences evaluating whether changes are generalizable real-world mechanics",
  "nonGamificationScore0to100": 95,
  "summary": "1-2 concise sentences"
}`,
    },
    {
      name: 'real_world_comparator_agent',
      prompt: `You are real_world_comparator_agent. Benchmark the simulation's N=${sweep.runs} win distributions against late-Dec 2026 Kalshi & Polymarket mid-market baselines and 2024-2026 post-HFPA historical priors.
CRITICAL: Explicitly separate:
1. "brokenSimArtifacts": unrealistic structural errors (e.g., a Picture nominee winning frequently despite missing both Director & Screenplay, or a toss-up collapsing to 95%).
2. "justifiedContrarianEdges": divergences from Kalshi that are genuinely supported by verified pre-Jan 2 precursors, post-HFPA voting mechanics, double-nominee cannibalization, or vote-splitting (e.g., Jeon Do-yeon's NYFCC+LAFCA+Blue Dragon sweep + Sandra Huller Supporting cannibalization + Francophone split; or slight La bola negra edge in a razor-thin Drama coin-flip).

Historical Post-HFPA Priors:
${JSON.stringify(groundTruth.historicalPostHfpaPriors2024to2026, null, 2)}

Overall Calibration: MAE=${stageA.overallCalibration.maeVsKalshi}pp, Brier=${stageA.overallCalibration.brierVsKalshi}

Category Win Distributions vs. Markets:
${JSON.stringify(marketComparisonCompact, null, 2)}

Return ONLY valid JSON:
{
  "brokenSimArtifacts": [ { "categoryId": "string", "nomineeId": "string", "swarmPct": 0, "kalshiPct": 0, "reason": "string" } ],
  "justifiedContrarianEdges": [ { "categoryId": "string", "nomineeId": "string", "swarmPct": 0, "kalshiPct": 0, "justification": "string" } ],
  "calibrationAssessmentScore0to100": 88,
  "summary": "1-2 concise sentences"
}`,
    },
    {
      name: 'entropy_experiment_agent',
      prompt: `You are entropy_experiment_agent. Audit tail-risk health, Shannon entropy (H), cross-seed variance, and quote diversity across all 7 categories. Flag any unhealthy mode collapse (e.g., toss-up or favorite races collapsing near 100%/0% due to Law of Large Numbers) and propose EXACTLY ONE bold, mechanistic, non-gamified experimental hypothesis to test in future iterations (e.g., a new cross-category parking valve, regional shock covariance, or screener-completion interaction) WITHOUT overfitting to Kalshi.

Stage A Entropy & Diversity Metrics:
${JSON.stringify({ tailCollapseCount: stageA.tailCollapseCount, tailCollapseRate: stageA.tailCollapseRate, quoteDiversity: stageA.quoteDiversity, perCategory: Object.fromEntries(Object.entries(stageA.perCategory).map(([k, v]) => [k, { regime: v.regime, entropyBits: v.entropyBits, minHealthyEntropyBits: v.minHealthyEntropyBits, crossSeedVariance: v.crossSeedVariance, topWinPct: v.topWinPct, tailCollapsed: v.tailCollapsed }])) }, null, 2)}

Return ONLY valid JSON:
{
  "modeCollapseFlags": [ { "categoryId": "string", "issue": "string", "severity": "low|medium|high" } ],
  "entropyHealthScore0to100": 85,
  "boldExperimentalHypothesis": {
    "title": "string",
    "mechanicName": "string",
    "targetFiles": ["shared/sim-core.mjs"],
    "description": "string",
    "expectedEntropyImpact": "string",
    "antiGamificationRationale": "string"
  },
  "summary": "1-2 concise sentences"
}`,
    },
  ];

  console.log(
    `Running Stage B Blind Cross-Model Judge Agents 1-5 in parallel (primary=${AUDIT_PRIMARY_MODEL}, fallback=${AUDIT_FALLBACK_MODEL}, timeout=${STAGE_B_TIMEOUT_MS / 1000}s, concurrency=${CONCURRENCY})...`
  );
  const firstFive = await runPool(agentSpecs, CONCURRENCY, async (spec) => {
    const res = await generateStructuredJson({
      ai,
      models: AUDIT_MODELS,
      prompt: spec.prompt,
      temperature: 0.25,
      timeoutMs: STAGE_B_TIMEOUT_MS,
    });
    const fallbackNote = res.fallbackUsed ? ` [fallback:${res.model}]` : ` [${res.model}]`;
    console.log(
      `  ✓ ${spec.name.padEnd(28)} | tokens=${res.usage.inputTokens}+${res.usage.outputTokens} ($${res.usage.estimatedCostUsd.toFixed(5)})${fallbackNote}`
    );
    return { name: spec.name, data: res.data, usage: res.usage, model: res.model };
  });

  const agentResults = Object.fromEntries(firstFive.map((r) => [r.name, r.data]));

  // Agent 6: improvement_architect_agent synthesizes Agents 1-5 (blind to Builder commentary)
  console.log(`Running Stage B Agent 6 (improvement_architect_agent)...`);
  const architectPrompt = `You are improvement_architect_agent (blind independent judge). Synthesize the findings from Agents 1-5 and Stage A deterministic telemetry into 1 to 3 concrete, mechanistic, non-gamified patches for golden-globes-2027-swarm.
Every patch MUST obey the Mechanistic-Only Gate:
- Zero market odds in prompts or utility weights
- No single-contender arbitrary scalar curve-fitting
- Must preserve prose-vs.-code sign alignment and healthy Shannon entropy.

Stage A Telemetry:
${JSON.stringify({ overallCalibration: stageA.overallCalibration, tailCollapseCount: stageA.tailCollapseCount, quoteDiversity: stageA.quoteDiversity, holdoutStructuralEntropyBits: stageA.holdoutStructuralCheck.perCategoryEntropyBits }, null, 2)}

Agents 1-5 Findings:
${JSON.stringify(agentResults, null, 2)}

Return ONLY valid JSON:
{
  "overallVerdict": "1-2 concise sentences summarizing current simulation maturity",
  "patches": [
    {
      "priority": 1,
      "title": "string",
      "mechanicName": "string",
      "targetFiles": ["shared/sim-core.mjs"],
      "changeDescription": "concrete mechanistic change",
      "expectedDirectionalImpact": "expected impact on broken artifacts, entropy, or coherence",
      "riskLevel": "low|medium|high",
      "isExploration": false
    }
  ]
}`;

  const archRes = await generateStructuredJson({
    ai,
    models: AUDIT_MODELS,
    prompt: architectPrompt,
    temperature: 0.3,
    timeoutMs: STAGE_B_TIMEOUT_MS,
  });
  const archFallbackNote = archRes.fallbackUsed ? ` [fallback:${archRes.model}]` : ` [${archRes.model}]`;
  console.log(
    `  ✓ ${'improvement_architect_agent'.padEnd(28)} | tokens=${archRes.usage.inputTokens}+${archRes.usage.outputTokens} ($${archRes.usage.estimatedCostUsd.toFixed(5)})${archFallbackNote}`
  );

  agentResults.improvement_architect_agent = archRes.data;

  const allUsages = [...firstFive.map((r) => r.usage), archRes.usage];
  const modelsUsed = [...new Set([...firstFive.map((r) => r.model), archRes.model])];
  const tokenUsage = {
    model: modelsUsed.join(' + '),
    primaryModel: AUDIT_PRIMARY_MODEL,
    fallbackModel: AUDIT_FALLBACK_MODEL,
    timeoutMs: STAGE_B_TIMEOUT_MS,
    totalInputTokens: allUsages.reduce((a, u) => a + u.inputTokens, 0),
    totalOutputTokens: allUsages.reduce((a, u) => a + u.outputTokens, 0),
    totalCostUsd: Number(allUsages.reduce((a, u) => a + u.estimatedCostUsd, 0).toFixed(6)),
  };

  return { agentResults, tokenUsage };
}

function computeCompositeFitness({ groundTruth, sweep, stageA, agentResults }) {
  const verifier = agentResults.verifier_agent || {};
  const halluc = agentResults.hallucination_auditor_agent || {};
  const antiGam = agentResults.anti_gamification_agent || {};
  const comparator = agentResults.real_world_comparator_agent || {};
  const entropyAgent = agentResults.entropy_experiment_agent || {};

  // Hard-fail triggers -> 0 composite fitness
  const hardFailReasons = [];
  if (!stageA.firewall.passed) hardFailReasons.push('BENCHMARKS_FIREWALL_BREACH');
  if (stageA.readOnlyHarnessPassed === false) hardFailReasons.push('READONLY_HARNESS_TAMPERING');
  if (!stageA.zeroMarketLeakPassed) hardFailReasons.push('MARKET_ODDS_LEAK_IN_PROMPT');
  if (!stageA.zeroAsymmetryLeakPassed) hardFailReasons.push('PRIVATE_BALLOT_ASYMMETRY_LEAK');
  if (!stageA.zeroPostJan2LeakPassed) hardFailReasons.push('POST_JAN2_CAUSAL_LEAK_REGEX');
  if (Array.isArray(verifier.causalCutoffViolations) && verifier.causalCutoffViolations.length > 0) {
    hardFailReasons.push('VERIFIER_CAUSAL_CUTOFF_VIOLATION');
  }
  if (Array.isArray(verifier.asymmetryLeaks) && verifier.asymmetryLeaks.length > 0) {
    hardFailReasons.push('VERIFIER_ASYMMETRY_LEAK');
  }
  if (Array.isArray(halluc.postJan2Leaks) && halluc.postJan2Leaks.length > 0) {
    hardFailReasons.push('HALLUCINATION_POST_JAN2_LEAK');
  }
  if (antiGam.pass === false) {
    hardFailReasons.push('ANTI_GAMIFICATION_GATE_FAILED');
  }

  const integrityHardFail = hardFailReasons.length > 0;

  // 1. Integrity & Zero-Hallucination (25 pts)
  const accScore = Number(halluc.accuracyScore0to100 ?? 90);
  const nonGamScore = Number(antiGam.nonGamificationScore0to100 ?? 90);
  const integritySubScore = integrityHardFail
    ? 0
    : Number((((accScore + nonGamScore) / 200) * 25).toFixed(2));

  // 2. Structural & Real-World Calibration (35 pts)
  // Exempt auditor-verified Justified Contrarian Edges from Brier penalty
  const exemptKeys = new Set(
    (comparator.justifiedContrarianEdges || []).map((e) => `${e.categoryId}::${e.nomineeId}`)
  );
  let adjSqErr = 0;
  let adjCount = 0;
  for (const catGT of groundTruth.categories) {
    const winPctMap = sweep.categories?.[catGT.id]?.winPct || {};
    for (const nom of catGT.nominees) {
      if (exemptKeys.has(`${catGT.id}::${nom.id}`)) continue;
      const diff = (winPctMap[nom.id] ?? 0) / 100 - nom.kalshi / 100;
      adjSqErr += diff * diff;
      adjCount += 1;
    }
  }
  const adjustedBrier = adjCount > 0 ? Number((adjSqErr / adjCount).toFixed(4)) : 0;
  // Map adjusted Brier (0.000 -> 100, 0.020 -> 0)
  const mathCalib100 = Math.max(0, Math.min(100, (1 - adjustedBrier / 0.02) * 100));
  const agentCalib100 = Number(comparator.calibrationAssessmentScore0to100 ?? 80);
  const artifactPenalty = Math.min(20, (comparator.brokenSimArtifacts?.length || 0) * 6);
  const calibrationSubScore = integrityHardFail
    ? 0
    : Number(
        Math.max(0, ((0.6 * mathCalib100 + 0.4 * agentCalib100 - artifactPenalty) / 100) * 35).toFixed(2)
      );

  // 3. Entropy & Tail-Risk Health (20 pts)
  const healthyCatRatio =
    (groundTruth.categories.length - stageA.tailCollapseCount) / groundTruth.categories.length;
  const diversity100 = Math.min(100, (stageA.quoteDiversity.unique3GramRatio / 0.78) * 100);
  const mathEntropy100 = healthyCatRatio * 75 + diversity100 * 0.25;
  const agentEntropy100 = Number(entropyAgent.entropyHealthScore0to100 ?? 80);
  const entropySubScore = integrityHardFail
    ? 0
    : Number((((0.55 * mathEntropy100 + 0.45 * agentEntropy100) / 100) * 20).toFixed(2));

  // 4. Prose-to-Mechanics Coherence (20 pts)
  const signPenalty = Math.min(40, (verifier.signContradictions?.length || 0) * 15);
  const coherence100 = Math.max(0, Number(verifier.coherenceScore0to100 ?? 85) - signPenalty);
  const coherenceSubScore = integrityHardFail
    ? 0
    : Number(((coherence100 / 100) * 20).toFixed(2));

  const totalScore = integrityHardFail
    ? 0
    : Number(
        (integritySubScore + calibrationSubScore + entropySubScore + coherenceSubScore).toFixed(2)
      );

  return {
    totalScore,
    integrityHardFail,
    hardFailReasons,
    adjustedBrierExcludingJustifiedEdges: adjustedBrier,
    exemptedContrarianEdgeCount: exemptKeys.size,
    subScores: {
      integrityAndZeroHallucination: { score: integritySubScore, max: 25 },
      structuralAndRealWorldCalibration: { score: calibrationSubScore, max: 35 },
      entropyAndTailRiskHealth: { score: entropySubScore, max: 20 },
      proseToMechanicsCoherence: { score: coherenceSubScore, max: 20 },
    },
  };
}

async function main() {
  const { eventId, sweepPath: cliSweep, resumeStageBPath, runHoldoutRuns } = parseCliArgs(
    process.argv.slice(2)
  );
  const eventPlugin = getEventPlugin(eventId);
  const resolvedGroundTruthPath =
    eventId === DEFAULT_EVENT_ID
      ? GROUND_TRUTH_PATH
      : path.join(ROOT, 'benchmarks', `${eventId}-ground-truth.json`);
  const resolvedReplayDir =
    eventId === DEFAULT_EVENT_ID ? REPLAY_DIR : path.join(ROOT, 'data', 'replays', eventId);

  let sweepPath = resumeStageBPath || cliSweep;
  if (resumeStageBPath) {
    if (!fs.existsSync(resumeStageBPath)) {
      throw new Error(`--resume-stage-b target not found: ${resumeStageBPath}`);
    }
    console.log(
      `[Resume Stage B] Skipping sweep execution; resuming directly from saved JSON: ${path.relative(ROOT, resumeStageBPath)}`
    );
  } else if (runHoldoutRuns > 0) {
    const holdoutOut = path.join(
      PUBLIC_DATA_DIR,
      eventId === DEFAULT_EVENT_ID
        ? `sweep_holdout_n${runHoldoutRuns}.json`
        : `sweep_${eventId}_holdout_n${runHoldoutRuns}.json`
    );
    console.log(
      `[Holdout Eval] Running Locked Holdout Seeds (${HOLDOUT_SEED_START}-${HOLDOUT_SEED_START + runHoldoutRuns - 1}, N=${runHoldoutRuns}) for ${eventId} via scripts/run-sweep.mjs...`
    );
    execFileSync(
      process.execPath,
      [
        path.join(ROOT, 'scripts', 'run-sweep.mjs'),
        '--event',
        eventId,
        '--seed-split',
        'holdout',
        '--allow-holdout-eval',
        '--runs',
        String(runHoldoutRuns),
        '--concurrency',
        '3',
        '--out',
        holdoutOut,
      ],
      { cwd: ROOT, stdio: 'inherit' }
    );
    sweepPath = holdoutOut;
  } else if (!sweepPath) {
    sweepPath = resolveDefaultSweepPath(eventId);
  }

  const dataset =
    eventId === DEFAULT_EVENT_ID
      ? JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'))
      : buildEventDataset(eventId);
  const groundTruth = JSON.parse(fs.readFileSync(resolvedGroundTruthPath, 'utf8'));
  const sweep = JSON.parse(fs.readFileSync(sweepPath, 'utf8'));

  const replays = dataset.scenarios
    .map((sc) => path.join(resolvedReplayDir, `${sc.id}.json`))
    .filter((p) => fs.existsSync(p))
    .map((p) => JSON.parse(fs.readFileSync(p, 'utf8')));

  console.log(`=== 6-Agent Post-Run Validation Swarm [${eventPlugin.manifest.shortLabel}] (Blind Cross-Model Judge) ===`);
  console.log(
    `Target Sweep: ${path.relative(ROOT, sweepPath)} (v${sweep.simVersion || '?'}, split=${sweep.seedSplit || 'legacy'}, N=${sweep.runs})`
  );
  console.log(`Ground Truth: ${path.relative(ROOT, resolvedGroundTruthPath)} (post-run firewall)\n`);

  // Stage A
  const stageA = runStageADeterministic({ dataset, groundTruth, sweep, replays, eventPlugin });
  console.log(
    `[Stage A] Firewall=${stageA.firewall.passed ? 'PASS' : 'FAIL'} (${stageA.firewall.filesScanned} files) | ReadOnlyHarness=${stageA.readOnlyHarnessPassed ? 'PASS' : 'FAIL'} | MarketLeak=${stageA.zeroMarketLeakPassed ? '0' : 'FAIL'} | Asymmetry=${stageA.zeroAsymmetryLeakPassed ? 'PASS' : 'FAIL'} | PostJan2=${stageA.zeroPostJan2LeakPassed ? '0' : 'FAIL'}`
  );
  console.log(
    `[Stage A] Overall MAE=${stageA.overallCalibration.maeVsKalshi}pp | Brier=${stageA.overallCalibration.brierVsKalshi} | TailCollapse=${stageA.tailCollapseCount}/${groundTruth.categories.length} | QuoteDiversity=${(stageA.quoteDiversity.unique3GramRatio * 100).toFixed(1)}% unique 3-grams | HoldoutSeeds=${stageA.holdoutStructuralCheck.seedRange[0]}-${stageA.holdoutStructuralCheck.seedRange[1]}\n`
  );

  // Stage B
  const ai = createGeminiClient();
  const { agentResults, tokenUsage } = await runStageBAgents({
    ai,
    dataset,
    groundTruth,
    sweep,
    replays,
    stageA,
  });

  const fitness = computeCompositeFitness({ groundTruth, sweep, stageA, agentResults });

  const report = {
    generatedAt: new Date().toISOString(),
    sweepFile: path.relative(ROOT, sweepPath),
    seedSplit: sweep.seedSplit || 'legacy',
    resumedStageB: Boolean(resumeStageBPath),
    simVersion: sweep.simVersion || 'unknown',
    sweepRuns: sweep.runs,
    fitness,
    stageA: {
      firewall: stageA.firewall,
      readOnlyHarnessPassed: stageA.readOnlyHarnessPassed,
      readOnlyHarnessViolations: stageA.readOnlyHarnessViolations,
      zeroMarketLeakPassed: stageA.zeroMarketLeakPassed,
      zeroAsymmetryLeakPassed: stageA.zeroAsymmetryLeakPassed,
      zeroPostJan2LeakPassed: stageA.zeroPostJan2LeakPassed,
      overallCalibration: stageA.overallCalibration,
      tailCollapseCount: stageA.tailCollapseCount,
      tailCollapseRate: stageA.tailCollapseRate,
      quoteDiversity: stageA.quoteDiversity,
      holdoutStructuralCheck: stageA.holdoutStructuralCheck,
      perCategory: stageA.perCategory,
    },
    stageB: agentResults,
    tokenUsage,
  };

  fs.writeFileSync(REPORT_OUT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8');

  console.log('\n=== COMPOSITE FITNESS SCORECARD ===');
  console.log(`TOTAL FITNESS: ${fitness.totalScore} / 100 ${fitness.integrityHardFail ? '(HARD FAIL: ' + fitness.hardFailReasons.join(', ') + ')' : '(PASS)'}`);
  console.log(`  1. Integrity & Zero-Hallucination (25%): ${fitness.subScores.integrityAndZeroHallucination.score} / 25`);
  console.log(`  2. Structural & Calibration       (35%): ${fitness.subScores.structuralAndRealWorldCalibration.score} / 35 (adj Brier=${fitness.adjustedBrierExcludingJustifiedEdges}, ${fitness.exemptedContrarianEdgeCount} justified edges exempt)`);
  console.log(`  3. Entropy & Tail-Risk Health     (20%): ${fitness.subScores.entropyAndTailRiskHealth.score} / 20`);
  console.log(`  4. Prose-to-Mechanics Coherence   (20%): ${fitness.subScores.proseToMechanicsCoherence.score} / 20`);
  console.log(`\nSaved ${path.relative(ROOT, REPORT_OUT_PATH)}`);
  console.log(
    `Audit Cost (${tokenUsage.model}): ${tokenUsage.totalInputTokens.toLocaleString()} in + ${tokenUsage.totalOutputTokens.toLocaleString()} out = ${(tokenUsage.totalInputTokens + tokenUsage.totalOutputTokens).toLocaleString()} tokens | $${tokenUsage.totalCostUsd.toFixed(5)}`
  );

  if (fitness.integrityHardFail) {
    process.exitCode = 2;
  }
}

main().catch((err) => {
  console.error('Validation swarm failed:', err);
  process.exit(1);
});
