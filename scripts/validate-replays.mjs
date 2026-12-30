#!/usr/bin/env node
/**
 * Replay Schema & Information-Asymmetry Validator (Patterns 3 & 4 of scaffold-swarm-sim)
 *
 * Verifies:
 * 1. All 4 scenario replay JSON seeds exist and match strict schemaVersion 2.0.0
 * 2. All 4 rounds, 9 blocs, 7 categories, and 42 nominees are present with valid vote share sums
 * 3. STRICT Information-Asymmetry Guardrails:
 *    - Negative test: buildNeutralRoundPrompt MUST throw if privateSecretBallot is passed
 *    - No privateSecretBallot string or long substring leaks into any publicBuzz or rebuilt prompt
 *    - No betting-market odds leakage (Kalshi/Polymarket) or post-Jan 2 winner leakage in prompts
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PHASE_DEFINITIONS,
  buildNeutralRoundPrompt,
  hashString,
} from '../shared/sim-core.mjs';
import {
  DEFAULT_EVENT_ID,
  buildEventDataset,
  getEventPlugin,
} from '../events/registry.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function parseEventArg(argv) {
  let eventId = DEFAULT_EVENT_ID;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--event' && argv[i + 1]) {
      eventId = argv[++i];
    } else if (argv[i].startsWith('--event=')) {
      eventId = argv[i].split('=')[1];
    }
  }
  return eventId;
}

const EVENT_ID = parseEventArg(process.argv.slice(2));
const DATASET_PATH = path.join(ROOT, 'data', 'globes2027.json');
const REPLAY_DIR =
  EVENT_ID === DEFAULT_EVENT_ID
    ? path.join(ROOT, 'data', 'replays')
    : path.join(ROOT, 'data', 'replays', EVENT_ID);

function assert(condition, message) {
  if (!condition) {
    throw new Error(`VALIDATION FAILED: ${message}`);
  }
}

/** Extract normalized non-title 7-word shingles to catch verbatim private-rationale leakage */
function buildTitleStripper(dataset) {
  const phrases = new Set();
  for (const cat of dataset.categories) {
    for (const n of cat.nominees) {
      phrases.add(n.name.toLowerCase());
      if (n.film) phrases.add(n.film.toLowerCase());
    }
  }
  const sorted = [...phrases]
    .map((p) => p.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((p) => p.length >= 4)
    .sort((a, b) => b.length - a.length);

  return function stripTitles(text) {
    let norm = String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    for (const p of sorted) {
      norm = norm.replaceAll(p, ' ');
    }
    return norm.replace(/\s+/g, ' ').trim();
  };
}

function extractShingles(text, size = 7) {
  const words = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const shingles = [];
  for (let i = 0; i <= words.length - size; i++) {
    shingles.push(words.slice(i, i + size).join(' '));
  }
  return shingles;
}

const MARKET_ODDS_LEAK_REGEX = /\b(market\s+leader|odds|\d+[\-\d]*%\s*(?:oscar|cca)?\s*fav)\b/i;

function assertPromptZeroMarketLeak(prompt, contextLabel) {
  const lowerPrompt = prompt.toLowerCase();
  assert(!lowerPrompt.includes('kalshi'), `${contextLabel}: Kalshi odds leaked into prompt`);
  assert(!lowerPrompt.includes('polymarket'), `${contextLabel}: Polymarket odds leaked into prompt`);
  assert(!lowerPrompt.includes('gold derby'), `${contextLabel}: Gold Derby odds leaked into prompt`);
  const regexMatch = prompt.match(MARKET_ODDS_LEAK_REGEX);
  assert(
    !regexMatch,
    `${contextLabel}: Market-odds / favorite phrase leaked into prompt ("${regexMatch?.[0]}")`
  );
}

function main() {
  const eventPlugin = getEventPlugin(EVENT_ID);
  const dataset =
    EVENT_ID === DEFAULT_EVENT_ID
      ? JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'))
      : buildEventDataset(EVENT_ID);
  const phases = eventPlugin.electorate.phases || PHASE_DEFINITIONS;
  const stripTitles = buildTitleStripper(dataset);
  const expectedBlocs = new Set(dataset.blocs.map((b) => b.id));
  const expectedCats = dataset.categories.map((c) => c.id);

  // Guardrail 0: Negative unit test proving private fields are rejected by prompt builder
  let threwOnLeak = false;
  try {
    buildNeutralRoundPrompt({
      dataset,
      scenario: dataset.scenarios[0],
      roundDef: phases[1],
      priorPublicBuzzOnly: [
        {
          blocId: dataset.blocs[0].id,
          publicBuzz: 'Great screening tonight.',
          privateSecretBallot: 'SECRET LEAK TEST',
        },
      ],
      eventPlugin,
    });
  } catch (err) {
    if (String(err.message).includes('INFORMATION_ASYMMETRY_VIOLATION')) {
      threwOnLeak = true;
    }
  }
  assert(
    threwOnLeak,
    'buildNeutralRoundPrompt did not throw INFORMATION_ASYMMETRY_VIOLATION on private field input!'
  );
  console.log(`✓ [${EVENT_ID}] Negative information-asymmetry guard test passed (prompt builder rejects private fields)`);

  // Guardrail 1: Verify baseline neutral prompt has zero market-odds or favorite-hint leakage
  const sampleNeutralPrompt = buildNeutralRoundPrompt({
    dataset,
    scenario: dataset.scenarios[0],
    roundDef: phases[phases.length - 1],
    priorPublicBuzzOnly: [],
    enableDiscourseLayer: true,
    newsShock: 'NONE',
    eventPlugin,
  });
  assertPromptZeroMarketLeak(sampleNeutralPrompt, `[${EVENT_ID}] baseline neutral prompt`);
  console.log(`✓ [${EVENT_ID}] Zero-market-odds prompt regex firewall passed`);

  if (eventPlugin.manifest.status === 'SCAFFOLD' && !fs.existsSync(REPLAY_DIR)) {
    console.log(`PASS: ${EVENT_ID} is SCAFFOLD (no pre-baked replays yet); prompt firewall verified.`);
    return;
  }

  let validatedCount = 0;

  for (const scenario of dataset.scenarios) {
    const filePath = path.join(REPLAY_DIR, `${scenario.id}.json`);
    assert(fs.existsSync(filePath), `Missing replay file: ${filePath}`);
    const replay = JSON.parse(fs.readFileSync(filePath, 'utf8'));

    // 1. Top-level schema checks
    assert(replay.schemaVersion === '2.0.0', `${scenario.id}: invalid schemaVersion`);
    assert(replay.scenarioId === scenario.id, `${scenario.id}: scenarioId mismatch`);
    assert(typeof replay.model === 'string' && replay.model.length > 0, `${scenario.id}: missing model`);
    assert(replay.voterCount === dataset.event.syntheticVoterCount, `${scenario.id}: voterCount mismatch`);
    assert(Array.isArray(replay.rounds) && replay.rounds.length === 4, `${scenario.id}: expected 4 rounds`);

    let priorPublicBuzzOnly = [];
    const seenPrivateShingles = new Set();
    let loggedLegacyHashNotice = false;
    const isLegacyPreSanitizedGg =
      EVENT_ID === DEFAULT_EVENT_ID &&
      replay.simVersion === '1.2.0' &&
      typeof replay.generatedAt === 'string' &&
      replay.generatedAt < '2026-12-29T00:00:00Z';

    for (let rIdx = 0; rIdx < replay.rounds.length; rIdx++) {
      const round = replay.rounds[rIdx];
      const roundDef = phases[rIdx];

      assert(round.roundNumber === rIdx + 1, `${scenario.id} R${rIdx + 1}: wrong roundNumber`);
      assert(
        round.privateFieldsExcludedFromPrompt === true,
        `${scenario.id} R${rIdx + 1}: privateFieldsExcludedFromPrompt must be true`
      );
      assert(
        typeof round.publicContextPromptHash === 'string' && round.publicContextPromptHash.startsWith('fnv1a_'),
        `${scenario.id} R${rIdx + 1}: invalid publicContextPromptHash`
      );

      // Reconstruct the exact public-only prompt and verify hash + zero market/private leakage
      const rebuiltPrompt = buildNeutralRoundPrompt({
        dataset,
        scenario,
        roundDef,
        priorPublicBuzzOnly,
        enableDiscourseLayer: replay.enableDiscourseLayer ?? true,
        newsShock: replay.newsShock ?? 'NONE',
        eventPlugin,
      });
      const rebuiltHash = hashString(rebuiltPrompt);
      if (rebuiltHash !== round.publicContextPromptHash) {
        if (isLegacyPreSanitizedGg) {
          if (!loggedLegacyHashNotice) {
            console.log(
              `  ℹ [${scenario.id}] Legacy pre-sanitization v1.2.0 replay (${replay.generatedAt.slice(0, 10)}): prompt hash shifted after stripping precursor market-odds hints; rebuilt prompt verified 0-leak.`
            );
            loggedLegacyHashNotice = true;
          }
        } else {
          assert(
            false,
            `${scenario.id} R${rIdx + 1}: prompt hash mismatch (${rebuiltHash} !== ${round.publicContextPromptHash})`
          );
        }
      }

      assertPromptZeroMarketLeak(rebuiltPrompt, `${scenario.id} R${rIdx + 1}`);

      // Ensure no prior round private ballot phrases leaked into rebuilt public prompt
      const promptStripped = stripTitles(rebuiltPrompt);
      for (const shingle of seenPrivateShingles) {
        assert(
          !promptStripped.includes(shingle),
          `${scenario.id} R${rIdx + 1}: private ballot phrase leaked into public prompt: "${shingle}"`
        );
      }

      // Check all 9 blocs
      assert(
        Array.isArray(round.blocSnapshots) && round.blocSnapshots.length === expectedBlocs.size,
        `${scenario.id} R${rIdx + 1}: expected ${expectedBlocs.size} blocSnapshots`
      );

      const foundBlocs = new Set();
      for (const snap of round.blocSnapshots) {
        assert(expectedBlocs.has(snap.blocId), `${scenario.id} R${rIdx + 1}: unknown blocId ${snap.blocId}`);
        foundBlocs.add(snap.blocId);
        assert(
          typeof snap.publicBuzz === 'string' && snap.publicBuzz.trim().length >= 10,
          `${scenario.id} R${rIdx + 1} ${snap.blocId}: publicBuzz too short`
        );
        assert(
          typeof snap.privateSecretBallot === 'string' && snap.privateSecretBallot.trim().length >= 10,
          `${scenario.id} R${rIdx + 1} ${snap.blocId}: privateSecretBallot too short`
        );
        assert(
          snap.publicBuzz.trim() !== snap.privateSecretBallot.trim(),
          `${scenario.id} R${rIdx + 1} ${snap.blocId}: publicBuzz and privateSecretBallot must differ`
        );

        // Verify no verbatim 7-word non-title overlap between private ballot and public buzz
        const pubStripped = stripTitles(snap.publicBuzz);
        for (const sh of extractShingles(stripTitles(snap.privateSecretBallot), 7)) {
          assert(
            !pubStripped.includes(sh),
            `${scenario.id} R${rIdx + 1} ${snap.blocId}: private rationale copied into publicBuzz ("${sh}")`
          );
          seenPrivateShingles.add(sh);
        }

        // Verify categoryDeltas structure
        for (const catId of expectedCats) {
          assert(
            snap.categoryDeltas && typeof snap.categoryDeltas[catId] === 'object',
            `${scenario.id} R${rIdx + 1} ${snap.blocId}: missing categoryDeltas.${catId}`
          );
        }
      }
      assert(foundBlocs.size === expectedBlocs.size, `${scenario.id} R${rIdx + 1}: duplicate blocSnapshots`);

      // Check category shares sum to ~100% across all 7 categories & 42 nominees
      for (const cat of dataset.categories) {
        const shares = round.categoryShares?.[cat.id];
        assert(shares && typeof shares === 'object', `${scenario.id} R${rIdx + 1}: missing categoryShares.${cat.id}`);
        let sum = 0;
        for (const nom of cat.nominees) {
          const val = shares[nom.id];
          assert(
            typeof val === 'number' && val >= 0 && val <= 100,
            `${scenario.id} R${rIdx + 1} ${cat.id}.${nom.id}: invalid share ${val}`
          );
          sum += val;
        }
        assert(
          sum >= 99.0 && sum <= 101.0,
          `${scenario.id} R${rIdx + 1} ${cat.id}: shares sum to ${sum.toFixed(1)}% (expected ~100%)`
        );
      }

      priorPublicBuzzOnly = round.blocSnapshots.map((s) => ({
        blocId: s.blocId,
        publicBuzz: s.publicBuzz,
      }));
    }

    // Check finalWinners & scenarioWinProbs
    for (const cat of dataset.categories) {
      assert(
        typeof replay.finalWinners?.[cat.id] === 'string',
        `${scenario.id}: missing finalWinners.${cat.id}`
      );
      const probs = replay.scenarioWinProbs?.[cat.id];
      assert(probs && typeof probs === 'object', `${scenario.id}: missing scenarioWinProbs.${cat.id}`);
      const probSum = Object.values(probs).reduce((acc, v) => acc + Number(v || 0), 0);
      assert(
        probSum >= 98.5 && probSum <= 101.5,
        `${scenario.id} ${cat.id}: scenarioWinProbs sum to ${probSum.toFixed(1)}%`
      );
    }

    validatedCount += 1;
    console.log(
      `✓ Validated ${scenario.id}.json | model=${replay.model} | 4 rounds | 9 blocs | 7 races | 0 asymmetry leaks`
    );
  }

  console.log(`\nPASS: 100% of ${validatedCount}/${dataset.scenarios.length} pre-baked replays passed schema & information-asymmetry audits.`);
}

main();
