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
  VOTING_SYSTEMS,
  buildNeutralRoundPrompt,
  computeScenarioWinProbs,
  createRng,
  evaluateElectorateBallots,
  generateSyntheticVoters,
  randomNormal,
  tallyPreferentialIrv,
} from '../shared/sim-core.mjs';
import {
  buildEventDataset,
  getEventPlugin,
  listConfiguredPlugins,
} from '../events/registry.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATASET = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'data', 'globes2027.json'), 'utf8')
);
const GG_MECHANICS_SRC = fs.readFileSync(
  path.join(ROOT, 'events', 'golden-globes-2027', 'mechanics.mjs'),
  'utf8'
);

function collectCodeFiles(dir, exts = new Set(['.js', '.mjs', '.ts', '.tsx', '.json'])) {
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

test('Math Invariant 2: Probability sums across all registered events (plurality = 1.0, nomination_slate = K)', () => {
  const plugins = listConfiguredPlugins();
  assert.ok(plugins.length >= 3, 'Expected at least 3 configured event plugins');

  for (const plugin of plugins) {
    const dataset =
      plugin.id === 'golden-globes-2027' ? DATASET : buildEventDataset(plugin.id);
    const baseline = dataset.scenarios[0];
    const winProbs = computeScenarioWinProbs({
      dataset,
      scenarioParams: baseline.params,
      baseSeed: 1,
      trials: 100,
      enableDiscourseLayer: true,
      newsShock: 'NONE',
      eventPlugin: plugin,
    });

    for (const cat of dataset.categories) {
      const votingSystem = cat.votingSystem || plugin.manifest.votingSystem;
      const catMap = winProbs[cat.id];
      assert.ok(catMap, `Missing winProbs for ${plugin.id}:${cat.id}`);
      const totalProb = Object.values(catMap).reduce((acc, pct) => acc + pct / 100, 0);

      if (votingSystem === VOTING_SYSTEMS.NOMINATION_SLATE) {
        const expectedSlots = cat.nominationSlots || 5;
        assert.ok(
          Math.abs(totalProb - expectedSlots) <= 0.02,
          `[${plugin.id}:${cat.id}] nomination_slate expected slot sum=${expectedSlots} ± 0.02, got ${totalProb.toFixed(4)}`
        );
      } else {
        assert.ok(
          Math.abs(totalProb - 1.0) <= 0.001,
          `[${plugin.id}:${cat.id}] ${votingSystem} probabilities sum to ${totalProb.toFixed(6)} (expected 1.0 ± 0.001)`
        );
      }
    }
  }
});

test('Math Invariant 3: Monotonic directional response to Inject News Shock toggles (Golden Globes)', () => {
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
  assert.ok(
    chileProbs['picture-comedy']['wild-horse-nine'] <
      baseProbs['picture-comedy']['wild-horse-nine'],
    'CHILE_OPED_BACKLASH must reduce Wild Horse Nine'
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
  assert.ok(
    imaxProbs['picture-drama']['the-odyssey'] > baseProbs['picture-drama']['the-odyssey'],
    'THEATRICAL_MANIFESTO must lift The Odyssey'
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
  assert.ok(
    pileonProbs['picture-drama']['la-bola-negra'] < baseProbs['picture-drama']['la-bola-negra'],
    'MELODRAMA_PILEON must reduce La bola negra'
  );
});

test('Math Invariant 4: Strict preferential_irv round-elimination vote conservation & majority guarantee', () => {
  // 1. Direct deterministic IRV verification: Condorcet/consensus candidate B wins via runoff
  //    even though A leads Round 1 (40% A, 35% B, 25% C -> C eliminated, transfers to B -> B wins 60%)
  const nomineeIds = ['cand-a', 'cand-b', 'cand-c'];
  const ballots = [
    ...Array.from({ length: 40 }, () => ['cand-a', 'cand-c', 'cand-b']),
    ...Array.from({ length: 35 }, () => ['cand-b', 'cand-c', 'cand-a']),
    ...Array.from({ length: 25 }, () => ['cand-c', 'cand-b', 'cand-a']),
  ];
  const irv = tallyPreferentialIrv({ nomineeIds, rankedBallots: ballots });
  assert.equal(irv.winnerId, 'cand-b', 'Expected cand-b to win IRV runoff after cand-c elimination');
  assert.equal(irv.rounds.length, 2, 'Expected exactly 2 IRV rounds');
  assert.equal(irv.rounds[0].eliminatedId, 'cand-c');
  assert.equal(irv.rounds[0].redistributedVotes, 25);

  // Verify strict vote conservation at every single IRV round
  for (let i = 0; i < irv.rounds.length; i++) {
    const r = irv.rounds[i];
    const sumVotes = Object.values(r.voteCounts).reduce((a, b) => a + b, 0);
    assert.equal(
      sumVotes,
      ballots.length,
      `IRV round ${r.round} violated vote conservation (${sumVotes} !== ${ballots.length})`
    );
    if (i > 0) {
      assert.equal(
        r.activeContenders.length,
        irv.rounds[i - 1].activeContenders.length - 1,
        'Each non-final IRV round must eliminate exactly 1 contender'
      );
    }
  }
  const finalRound = irv.rounds[irv.rounds.length - 1];
  assert.equal(finalRound.majorityReached, true);
  assert.ok(
    finalRound.voteCounts[irv.winnerId] > finalRound.totalVotes / 2,
    'IRV final winner must hold >50% majority'
  );

  // 2. End-to-end engine IRV rollout (simulating Oscars Best Picture preferential ballot)
  const oscarNomsPlugin = getEventPlugin('oscar-noms-2027');
  const oscarDataset = buildEventDataset('oscar-noms-2027');
  const irvDataset = {
    ...oscarDataset,
    categories: [
      {
        ...oscarDataset.categories[0],
        votingSystem: VOTING_SYSTEMS.PREFERENTIAL_IRV,
      },
    ],
  };
  const voters = generateSyntheticVoters(irvDataset, 77, oscarNomsPlugin);
  const evalRes = evaluateElectorateBallots({
    dataset: irvDataset,
    voters,
    scenarioParams: irvDataset.scenarios[0].params,
    seed: 77,
    roundIndex: 3,
    eventPlugin: oscarNomsPlugin,
  });
  const telemetry = evalRes.irvTelemetry[irvDataset.categories[0].id];
  assert.ok(telemetry && telemetry.rounds.length >= 1, 'Expected IRV round telemetry');
  for (const r of telemetry.rounds) {
    const sum = Object.values(r.voteCounts).reduce((a, b) => a + b, 0);
    assert.equal(sum, voters.length, `Engine IRV round ${r.round} violated vote conservation`);
  }
  const winProbsIrv = computeScenarioWinProbs({
    dataset: irvDataset,
    scenarioParams: irvDataset.scenarios[0].params,
    baseSeed: 50,
    trials: 40,
    eventPlugin: oscarNomsPlugin,
  });
  const irvSum = Object.values(winProbsIrv[irvDataset.categories[0].id]).reduce(
    (acc, pct) => acc + pct / 100,
    0
  );
  assert.ok(
    Math.abs(irvSum - 1.0) <= 0.001,
    `IRV win probabilities must sum to 1.0 ± 0.001, got ${irvSum.toFixed(6)}`
  );
});

test('Firewall Invariant 1: Zero imports/references of benchmarks/ in events/, shared/, src/, and run-sweep.mjs', () => {
  const targets = [
    ...collectCodeFiles(path.join(ROOT, 'events')),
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

test('Firewall Invariant 2: Zero market odds terms in any neutral prompt across all registered events', () => {
  const forbiddenTerms = ['kalshi', 'polymarket', 'gold derby'];

  for (const plugin of listConfiguredPlugins()) {
    const dataset =
      plugin.id === 'golden-globes-2027' ? DATASET : buildEventDataset(plugin.id);
    const phases = plugin.electorate.phases || PHASE_DEFINITIONS;
    const shockIds = Object.keys(plugin.shocks || NEWS_SHOCKS);

    for (const scenario of dataset.scenarios) {
      for (const roundDef of phases) {
        for (const shockId of shockIds) {
          const prompt = buildNeutralRoundPrompt({
            dataset,
            scenario,
            roundDef,
            priorPublicBuzzOnly: [],
            enableDiscourseLayer: true,
            newsShock: shockId,
            eventPlugin: plugin,
          }).toLowerCase();

          for (const term of forbiddenTerms) {
            assert.ok(
              !prompt.includes(term),
              `Market leak "${term}" detected in prompt (${plugin.id}, ${scenario.id}, R${roundDef.roundNumber}, ${shockId})`
            );
          }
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

  assert.ok(
    (BLOC_AFFINITIES.BLOC_03?.['tom-cruise'] ?? 0) < 0,
    'BLOC_AFFINITIES.BLOC_03["tom-cruise"] must be negative'
  );
  const antiStuntMatch = GG_MECHANICS_SRC.match(
    /antiStuntPenalties\s*:\s*\{[\s\S]*?BLOC_03\s*:\s*\{[\s\S]*?'tom-cruise'\s*:\s*(-?\d+(?:\.\d+)?)/
  );
  assert.ok(
    antiStuntMatch,
    'Could not locate antiStuntPenalties.BLOC_03["tom-cruise"] in events/golden-globes-2027/mechanics.mjs'
  );
  assert.ok(
    Number(antiStuntMatch[1]) < 0,
    `antiStuntPenalties.BLOC_03["tom-cruise"] must be negative, got ${antiStuntMatch[1]}`
  );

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
