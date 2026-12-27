/**
 * READ-ONLY INDEPENDENT INVARIANT TEST SUITE (`npm run test:invariants`)
 *
 * CRITICAL GUARDRAIL:
 * `/sim-auto-improve` is STRICTLY FORBIDDEN from modifying this file.
 * Any git diff touching `tests/invariants.test.mjs` triggers an automatic
 * `REJECT & REVERT` in `sim-change-gater`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BLOC_AFFINITIES,
  NEWS_SHOCKS,
  PHASE_DEFINITIONS,
  buildNeutralRoundPrompt,
  computeScenarioWinProbs,
  createRng,
  evaluateElectorateBallots,
  generateSyntheticVoters,
  randomNormal,
} from '../shared/sim-core.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATASET = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'data', 'globes2027.json'), 'utf8')
);
const SIM_CORE_SRC = fs.readFileSync(
  path.join(ROOT, 'shared', 'sim-core.mjs'),
  'utf8'
);

function collectCodeFiles(dir, exts = new Set(['.js', '.mjs', '.ts', '.tsx'])) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectCodeFiles(full, exts));
    } else if (exts.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

test('Math Invariant 1: Zero-mean shock & latent symmetry across seeds', () => {
  // Verify Box-Muller PRNG symmetry across 20,000 draws
  const rng = createRng(424242);
  let sumNormal = 0;
  const N = 20000;
  for (let i = 0; i < N; i++) {
    sumNormal += randomNormal(rng);
  }
  const normalMean = sumNormal / N;
  assert.ok(
    Math.abs(normalMean) < 0.03,
    `Expected zero-mean normal draws, got mean=${normalMean.toFixed(5)}`
  );

  // Verify zero-mean voter latent & idiosyncratic jitter across 50 dev seeds
  let queerSum = 0;
  let queerCount = 0;
  let jitterSum = 0;
  let jitterCount = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const voters = generateSyntheticVoters(DATASET, seed);
    for (const v of voters) {
      queerSum += v.queerWaveLatent;
      queerCount += 1;
      for (const val of Object.values(v.personalJitter)) {
        jitterSum += val;
        jitterCount += 1;
      }
    }
  }
  const queerMean = queerSum / queerCount;
  const jitterMean = jitterSum / jitterCount;
  assert.ok(
    Math.abs(queerMean) < 0.05,
    `Expected zero-mean queerWaveLatent across seeds, got ${queerMean.toFixed(5)}`
  );
  assert.ok(
    Math.abs(jitterMean) < 0.05,
    `Expected zero-mean personalJitter across seeds, got ${jitterMean.toFixed(5)}`
  );
});

test('Math Invariant 2: Per-category win probabilities sum to 1.0 ± 0.001', () => {
  const baseline = DATASET.scenarios[0];
  const winProbs = computeScenarioWinProbs({
    dataset: DATASET,
    scenarioParams: baseline.params,
    baseSeed: 1,
    trials: 100,
    enableDiscourseLayer: true,
    newsShock: 'NONE',
  });

  for (const cat of DATASET.categories) {
    const catMap = winProbs[cat.id];
    assert.ok(catMap, `Missing winProbs for category ${cat.id}`);
    const totalProb = Object.values(catMap).reduce((acc, pct) => acc + pct / 100, 0);
    assert.ok(
      Math.abs(totalProb - 1.0) <= 0.001,
      `Category ${cat.id} win probabilities sum to ${totalProb.toFixed(6)} (expected 1.0 ± 0.001)`
    );
  }
});

test('Math Invariant 3: Monotonic directional response to Inject News Shock toggles', () => {
  const baseline = DATASET.scenarios[0];
  const baseProbs = computeScenarioWinProbs({
    dataset: DATASET,
    scenarioParams: baseline.params,
    baseSeed: 1,
    trials: 120,
    enableDiscourseLayer: true,
    newsShock: 'NONE',
  });

  // CHILE_OPED_BACKLASH must reduce Wild Horse Nine in picture-comedy
  const chileProbs = computeScenarioWinProbs({
    dataset: DATASET,
    scenarioParams: baseline.params,
    baseSeed: 1,
    trials: 120,
    enableDiscourseLayer: true,
    newsShock: 'CHILE_OPED_BACKLASH',
  });
  const whnBase = baseProbs['picture-comedy']['wild-horse-nine'];
  const whnChile = chileProbs['picture-comedy']['wild-horse-nine'];
  assert.ok(
    whnChile < whnBase,
    `CHILE_OPED_BACKLASH must reduce Wild Horse Nine (${whnChile}% vs baseline ${whnBase}%)`
  );

  // THEATRICAL_MANIFESTO must lift The Odyssey in picture-drama
  const imaxProbs = computeScenarioWinProbs({
    dataset: DATASET,
    scenarioParams: baseline.params,
    baseSeed: 1,
    trials: 120,
    enableDiscourseLayer: true,
    newsShock: 'THEATRICAL_MANIFESTO',
  });
  const odyBase = baseProbs['picture-drama']['the-odyssey'];
  const odyImax = imaxProbs['picture-drama']['the-odyssey'];
  assert.ok(
    odyImax > odyBase,
    `THEATRICAL_MANIFESTO must lift The Odyssey (${odyImax}% vs baseline ${odyBase}%)`
  );

  // MELODRAMA_PILEON must reduce La bola negra in picture-drama
  const pileonProbs = computeScenarioWinProbs({
    dataset: DATASET,
    scenarioParams: baseline.params,
    baseSeed: 1,
    trials: 120,
    enableDiscourseLayer: true,
    newsShock: 'MELODRAMA_PILEON',
  });
  const lbnBase = baseProbs['picture-drama']['la-bola-negra'];
  const lbnPileon = pileonProbs['picture-drama']['la-bola-negra'];
  assert.ok(
    lbnPileon < lbnBase,
    `MELODRAMA_PILEON must reduce La bola negra (${lbnPileon}% vs baseline ${lbnBase}%)`
  );
});

test('Firewall Invariant 1: Zero imports/references of benchmarks/ in sim & app code', () => {
  const targets = [
    ...collectCodeFiles(path.join(ROOT, 'shared')),
    ...collectCodeFiles(path.join(ROOT, 'src')),
    path.join(ROOT, 'scripts', 'run-sweep.mjs'),
  ].filter((p) => fs.existsSync(p));

  assert.ok(targets.length > 0, 'Expected source files to scan for firewall check');

  const importRegex =
    /(?:import\s+[^'"]*['"][^'"]*benchmarks\/|require\s*\(\s*['"][^'"]*benchmarks\/|from\s+['"][^'"]*benchmarks\/)/i;
  const gtReadRegex = /globes-2027-ground-truth/i;

  for (const filePath of targets) {
    const content = fs.readFileSync(filePath, 'utf8');
    const rel = path.relative(ROOT, filePath);
    assert.ok(!importRegex.test(content), `Firewall violation: ${rel} imports benchmarks/`);
    assert.ok(
      !gtReadRegex.test(content),
      `Firewall violation: ${rel} references globes-2027-ground-truth`
    );
  }
});

test('Firewall Invariant 2: Zero market odds terms in any neutral prompt permutation', () => {
  const forbiddenTerms = ['kalshi', 'polymarket', 'gold derby'];
  const shockIds = Object.keys(NEWS_SHOCKS);

  for (const scenario of DATASET.scenarios) {
    for (const roundDef of PHASE_DEFINITIONS) {
      for (const shockId of shockIds) {
        const prompt = buildNeutralRoundPrompt({
          dataset: DATASET,
          scenario,
          roundDef,
          priorPublicBuzzOnly: [],
          enableDiscourseLayer: true,
          newsShock: shockId,
        }).toLowerCase();

        for (const term of forbiddenTerms) {
          assert.ok(
            !prompt.includes(term),
            `Market leak "${term}" detected in prompt (${scenario.id}, R${roundDef.roundNumber}, ${shockId})`
          );
        }
      }
    }
  }
});

test('Firewall Invariant 3: Information asymmetry guard rejects private ballot fields', () => {
  const scenario = DATASET.scenarios[0];
  const roundDef = PHASE_DEFINITIONS[1];

  for (const forbiddenField of ['privateSecretBallot', 'hiddenState', 'secretBallot']) {
    assert.throws(
      () =>
        buildNeutralRoundPrompt({
          dataset: DATASET,
          scenario,
          roundDef,
          priorPublicBuzzOnly: [
            { blocId: 'BLOC_01', publicBuzz: 'Public screening chatter.', [forbiddenField]: 'SECRET' },
          ],
        }),
      /INFORMATION_ASYMMETRY_VIOLATION/,
      `Expected INFORMATION_ASYMMETRY_VIOLATION when passing ${forbiddenField}`
    );
  }
});

test('Prose-vs.-Code Sign Invariant: BLOC_03 prompt framing aligns with negative antiStuntPenalties', () => {
  const bloc03 = DATASET.blocs.find((b) => b.id === 'BLOC_03');
  assert.ok(bloc03, 'BLOC_03 must exist in globes2027.json');

  // 1. Prompt prose must express cynicism/rejection toward Tom Cruise / Penske stunts
  const descriptor = bloc03.neutralDescriptor.toLowerCase();
  assert.ok(
    descriptor.includes('cynicism') && descriptor.includes('tom cruise') && descriptor.includes('rejecting'),
    'BLOC_03 neutralDescriptor must explicitly reflect anti-stunt cynicism toward Tom Cruise'
  );

  const prompt = buildNeutralRoundPrompt({
    dataset: DATASET,
    scenario: DATASET.scenarios[0],
    roundDef: PHASE_DEFINITIONS[3],
    priorPublicBuzzOnly: [],
    enableDiscourseLayer: true,
    newsShock: 'NONE',
  }).toLowerCase();
  assert.ok(
    prompt.includes('bloc_03') && prompt.includes('cynicism') && prompt.includes('tom cruise'),
    'Neutral prompt discourseSection must reflect BLOC_03 anti-stunt cynicism'
  );

  // 2. Quantitative code signs for BLOC_03 must be negative on Tom Cruise & anti-stunt targets
  assert.ok(
    (BLOC_AFFINITIES.BLOC_03?.['tom-cruise'] ?? 0) < 0,
    'BLOC_AFFINITIES.BLOC_03["tom-cruise"] must be negative'
  );
  const antiStuntMatch = SIM_CORE_SRC.match(
    /antiStuntPenalties\s*:\s*\{[\s\S]*?BLOC_03\s*:\s*\{[\s\S]*?'tom-cruise'\s*:\s*(-?\d+(?:\.\d+)?)/
  );
  assert.ok(antiStuntMatch, 'Could not locate antiStuntPenalties.BLOC_03["tom-cruise"] in sim-core.mjs');
  assert.ok(
    Number(antiStuntMatch[1]) < 0,
    `antiStuntPenalties.BLOC_03["tom-cruise"] must be negative, got ${antiStuntMatch[1]}`
  );

  // 3. Behavioral check: BLOC_03 Tom Cruise votes must not increase when Discourse Layer is enabled
  let cruiseVotesOn = 0;
  let cruiseVotesOff = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const voters = generateSyntheticVoters(DATASET, seed);
    const resOn = evaluateElectorateBallots({
      dataset: DATASET,
      voters,
      scenarioParams: DATASET.scenarios[0].params,
      seed,
      roundIndex: 3,
      enableDiscourseLayer: true,
      newsShock: 'NONE',
    });
    const resOff = evaluateElectorateBallots({
      dataset: DATASET,
      voters,
      scenarioParams: DATASET.scenarios[0].params,
      seed,
      roundIndex: 3,
      enableDiscourseLayer: false,
      newsShock: 'NONE',
    });
    const bloc03Ids = new Set(voters.filter((v) => v.blocId === 'BLOC_03').map((v) => v.id));
    for (const vb of resOn.voterBallots) {
      if (bloc03Ids.has(vb.voterId) && vb.ballot['actor-comedy'] === 'tom-cruise') cruiseVotesOn++;
    }
    for (const vb of resOff.voterBallots) {
      if (bloc03Ids.has(vb.voterId) && vb.ballot['actor-comedy'] === 'tom-cruise') cruiseVotesOff++;
    }
  }
  assert.ok(
    cruiseVotesOn <= cruiseVotesOff,
    `Expected BLOC_03 Tom Cruise votes with Discourse Layer ON (${cruiseVotesOn}) <= OFF (${cruiseVotesOff})`
  );
});
