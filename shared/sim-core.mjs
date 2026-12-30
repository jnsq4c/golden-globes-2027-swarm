/**
 * Core deterministic + stochastic 2027 Awards Season ballot mechanics shared
 * across Node.js scripts (generate-replays, run-sweep, lock-forecast, server)
 * and the browser UI.
 *
 * Event-agnostic engine delegating event-specific priors, affinities, parking,
 * discourse, and news shocks to modular event plugins (`events/<event-id>/`).
 * Defaults to `golden-globes-2027` (v1.2.0) for bit-for-bit backwards compatibility.
 *
 * Supports three native voting systems via `shared/voting-systems.mjs`:
 * - `plurality`        (Golden Globes, Grammys, Critics' Choice, BAFTA, Actor Awards)
 * - `nomination_slate` (Jan 21 Oscar Nominations — multi-slot branch ballots)
 * - `preferential_irv` (Mar 14 Oscars Best Picture — instant-runoff ranked choice)
 */
import GOLDEN_GLOBES_MECHANICS, {
  BALLOT_EVAL_ORDER as GG_BALLOT_EVAL_ORDER,
  BLOC_AFFINITIES as GG_BLOC_AFFINITIES,
  BRANCH_SNUBBED_PICTURE_NOMINEES as GG_BRANCH_SNUBBED_PICTURE_NOMINEES,
  FORMAT_AXIS_CAP as GG_FORMAT_AXIS_CAP,
  NO_DIRECTOR_NO_SCREENPLAY_PENALTY as GG_NO_DIRECTOR_NO_SCREENPLAY_PENALTY,
} from '../events/golden-globes-2027/mechanics.mjs';
import GG_SHOCKS from '../events/golden-globes-2027/shocks.json' with { type: 'json' };
import {
  VOTING_SYSTEMS,
  tallyNominationSlate,
  tallyPlurality,
  tallyPreferentialIrv,
} from './voting-systems.mjs';

export { VOTING_SYSTEMS, tallyNominationSlate, tallyPlurality, tallyPreferentialIrv };

// Re-export Golden Globes v1.2.0 reference constants for backwards compatibility
export const NEWS_SHOCKS = GG_SHOCKS;
export const BLOC_AFFINITIES = GG_BLOC_AFFINITIES;
export const NO_DIRECTOR_NO_SCREENPLAY_PENALTY = GG_NO_DIRECTOR_NO_SCREENPLAY_PENALTY;
export const BRANCH_SNUBBED_PICTURE_NOMINEES = GG_BRANCH_SNUBBED_PICTURE_NOMINEES;
export const FORMAT_AXIS_CAP = GG_FORMAT_AXIS_CAP;
export const BALLOT_EVAL_ORDER = GG_BALLOT_EVAL_ORDER;

export const MODEL_PRICING_USD_PER_1M = {
  'gemini-3.5-flash-lite': { input: 0.075, output: 0.30 },
  'gemini-3.5-flash': { input: 0.30, output: 2.50 },
  'gemini-3-flash-preview': { input: 0.30, output: 2.50 },
  'gemini-2.5-flash': { input: 0.30, output: 2.50 },
  'gemini-3.1-pro-preview': { input: 1.25, output: 10.0 },
};

export function estimateCostUsd(model, inputTokens = 0, outputTokens = 0) {
  const pricing =
    MODEL_PRICING_USD_PER_1M[model] ||
    MODEL_PRICING_USD_PER_1M['gemini-3.5-flash-lite'];
  return (
    (inputTokens / 1_000_000) * pricing.input +
    (outputTokens / 1_000_000) * pricing.output
  );
}

/** Deterministic PRNG (Mulberry32) */
export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Box-Muller standard normal draw */
export function randomNormal(rng) {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

export const PHASE_DEFINITIONS = [
  {
    roundNumber: 1,
    phaseName: 'Ballots Drop',
    dateLabel: 'Dec 18, 2026',
    defaultHeadline: 'KPMG distributes final ballots; holiday screener triage begins',
  },
  {
    roundNumber: 2,
    phaseName: 'Precursor Wave',
    dateLabel: 'Dec 22, 2026',
    defaultHeadline: 'Forque, Florida & OAFFC honors ripple across linguistic press desks',
  },
  {
    roundNumber: 3,
    phaseName: 'Coalition Pivot',
    dateLabel: 'Dec 28, 2026',
    defaultHeadline: 'International blocs weigh theatrical ideology, political backlash & consolidation',
  },
  {
    roundNumber: 4,
    phaseName: 'KPMG Ballot Lock',
    dateLabel: 'Jan 2, 2027 · 5 PM PT',
    defaultHeadline: 'Final ballots sealed 24h before Critics Choice winners are revealed',
  },
];

function resolveMechanics(eventPlugin) {
  return eventPlugin?.mechanics || GOLDEN_GLOBES_MECHANICS;
}

function resolveShocks(eventPlugin) {
  return eventPlugin?.shocks || GG_SHOCKS;
}

function resolveVotingSystem(cat, dataset, eventPlugin) {
  return (
    cat.votingSystem ||
    eventPlugin?.manifest?.votingSystem ||
    dataset?.event?.votingSystem ||
    VOTING_SYSTEMS.PLURALITY
  );
}

/**
 * Generates deterministic synthetic voters matching the event's bloc shares.
 * Preserves bit-for-bit Golden Globes v1.2.0 RNG sequence when eventPlugin is omitted
 * or set to `golden-globes-2027`.
 */
export function generateSyntheticVoters(dataset, seed = 2027, eventPlugin = null) {
  const mechanics = resolveMechanics(eventPlugin);
  const blocAffinities = mechanics.BLOC_AFFINITIES || {};
  const rng = createRng(seed);
  const voters = [];
  const outletPrefixes = eventPlugin?.electorate?.outletPrefixes || [
    'Cine',
    'Pantalla',
    'Cahiers',
    'Kino',
    'Film',
    'Mundo',
    'Screen',
    'Critica',
    'Ecran',
    'Podium',
    'Vista',
    'Lens',
  ];

  // Collect all unique works/films for Bernoulli screener/listening completion gates
  const filmMap = new Map();
  for (const cat of dataset.categories) {
    for (const nom of cat.nominees) {
      const workKey = nom.film || nom.work || nom.name;
      const seenProb = typeof nom.seenProb === 'number' ? nom.seenProb : 0.85;
      if (!filmMap.has(workKey) || seenProb > filmMap.get(workKey)) {
        filmMap.set(workKey, seenProb);
      }
    }
  }

  let globalIdx = 0;
  for (const bloc of dataset.blocs) {
    const blocAff = blocAffinities[bloc.id] || {};
    const regions = Array.isArray(bloc.regions) && bloc.regions.length > 0 ? bloc.regions : ['Global'];
    for (let i = 0; i < bloc.voterCount; i++) {
      globalIdx += 1;
      const region = regions[i % regions.length];
      const prefix = outletPrefixes[(globalIdx * 7 + i) % outletPrefixes.length];
      const handle = `${prefix}-${String(globalIdx).padStart(3, '0')}`;

      // Roll Bernoulli seen_probability gate for each work, adjusted by bloc affinity
      const seenFilms = {};
      for (const [film, baseSeen] of filmMap.entries()) {
        const regionalBump = mechanics.getRegionalSeenBump
          ? mechanics.getRegionalSeenBump(film, bloc.id)
          : 0;
        const p = Math.min(0.99, Math.max(0.25, baseSeen + regionalBump));
        seenFilms[film] = rng() < p;
      }

      // Per-nominee idiosyncratic voter taste jitter
      const personalJitter = {};
      for (const cat of dataset.categories) {
        for (const nom of cat.nominees) {
          const affinityHint = blocAff[nom.id] || 0;
          personalJitter[nom.id] = randomNormal(rng) * 0.58 + affinityHint * 0.08 * randomNormal(rng);
        }
      }

      // Individual latent factor for cross-category cultural covariance
      const queerWaveLatent = randomNormal(rng);

      voters.push({
        id: `V_${String(globalIdx).padStart(3, '0')}`,
        handle,
        outletRegion: region,
        blocId: bloc.id,
        blocVoterIndex: i,
        branch: bloc.branch || null,
        blocColor: bloc.color,
        seenFilms,
        personalJitter,
        queerWaveLatent,
      });
    }
  }

  return voters;
}

/**
 * Evaluates all synthetic voters across an event's categories for a single seed/round,
 * supporting `plurality`, `nomination_slate`, and `preferential_irv` voting rulesets.
 */
export function evaluateElectorateBallots({
  dataset,
  voters,
  scenarioParams,
  llmBlocDeltas = {},
  seed = 2027,
  roundIndex = 3,
  enableDiscourseLayer = true,
  newsShock = 'NONE',
  eventPlugin = null,
}) {
  const mechanics = resolveMechanics(eventPlugin);
  const blocAffinities = mechanics.BLOC_AFFINITIES || {};
  const baseMeritMap = mechanics.BASE_MERIT_PRECURSOR || {};
  const intlWaveBlocs = mechanics.INTERNATIONAL_WAVE_BLOCS || new Set();
  const evalOrder =
    eventPlugin?.categories?.ballotEvalOrder ||
    mechanics.BALLOT_EVAL_ORDER ||
    dataset.categories.map((c) => c.id);

  const rng = createRng(seed * 997 + roundIndex * 131);
  const {
    strategicConsolidationRate = 0.5,
    precursorWeight = 1.0,
    fycBoost = 1.0,
    blocShockSigma = 0.35,
    repeatFilmPenalty = 0.45,
  } = scenarioParams;

  // Correlated electorate-wide + regional/bloc shocks
  const globalNomineeShocks = {};
  const globalSigma = 0.52 * (blocShockSigma / 0.35);
  for (const cat of dataset.categories) {
    for (const nom of cat.nominees) {
      globalNomineeShocks[nom.id] = randomNormal(rng) * globalSigma;
    }
  }

  // Shared electorate-wide cultural statement covariance shock
  const globalQueerWaveShock = enableDiscourseLayer ? randomNormal(rng) * 0.34 : 0;

  // Optional zero-mean cross-category regional bloc wave (isolated derived PRNG stream)
  const regionalWaveShocks = mechanics.getRegionalBlocWaveShocks
    ? mechanics.getRegionalBlocWaveShocks({
        dataset,
        scenarioParams,
        rng: createRng(((seed * 7919 + roundIndex * 313) ^ 0x5a5a5a5a) >>> 0),
        randomNormal,
      })
    : null;

  const blocShocks = {};
  for (const bloc of dataset.blocs) {
    blocShocks[bloc.id] = {};
    const regionalWave = randomNormal(rng) * blocShockSigma * 0.95;
    for (const cat of dataset.categories) {
      for (const nom of cat.nominees) {
        let shock =
          (globalNomineeShocks[nom.id] || 0) +
          randomNormal(rng) * blocShockSigma * 1.25;
        if (nom.isNonEnglish && intlWaveBlocs.has(bloc.id)) {
          shock += regionalWave * 0.55;
        }
        if (regionalWaveShocks?.[bloc.id]?.[nom.id]) {
          shock += regionalWaveShocks[bloc.id][nom.id];
        }
        blocShocks[bloc.id][nom.id] = shock;
      }
    }
  }

  const roundProgress = (roundIndex + 1) / 4; // 0.25 -> 0.50 -> 0.75 -> 1.00
  const catMap = Object.fromEntries(dataset.categories.map((c) => [c.id, c]));
  const blocMap = Object.fromEntries(dataset.blocs.map((b) => [b.id, b]));
  const pictureCat = catMap['oscar-nom-picture'];
  const pictureFilmByNomId = pictureCat
    ? Object.fromEntries(pictureCat.nominees.map((n) => [n.id, n.film || n.work || n.name]))
    : null;

  const singleChoicesByCategory = {};
  const rankedBallotsByCategory = {};
  for (const cat of dataset.categories) {
    singleChoicesByCategory[cat.id] = [];
    rankedBallotsByCategory[cat.id] = [];
  }

  const voterBallots = [];

  for (const voter of voters) {
    const bloc = blocMap[voter.blocId];
    const blocAff = blocAffinities[voter.blocId] || {};
    const blocDeltaByCat = llmBlocDeltas[voter.blocId] || {};
    const ballot = {};
    const rankedBallot = {};
    const conviction = {};
    const filmAwardsCount = {};

    for (const catId of evalOrder) {
      const cat = catMap[catId];
      if (!cat) continue;

      const votingSystem = resolveVotingSystem(cat, dataset, eventPlugin);

      // Branch-eligibility check for multi-slot branch nomination slates (e.g., Oscar Noms)
      if (
        Array.isArray(cat.eligibleBranches) &&
        cat.eligibleBranches.length > 0 &&
        voter.branch &&
        !cat.eligibleBranches.includes(voter.branch)
      ) {
        continue;
      }

      // Proportional branch participation cap (e.g., international wing split across Academy branches)
      if (
        cat.branchParticipation &&
        voter.branch &&
        typeof cat.branchParticipation[voter.branch] === 'number'
      ) {
        const share = cat.branchParticipation[voter.branch];
        const maxEligible = Math.max(1, Math.round((bloc?.voterCount || 1) * share));
        if ((voter.blocVoterIndex ?? 0) >= maxEligible) {
          continue;
        }
      }

      const catDeltas = blocDeltaByCat[catId] || {};
      const scores = [];

      for (const nom of cat.nominees) {
        const merit = baseMeritMap[nom.id] || {
          base: typeof nom.basePrior === 'number' ? nom.basePrior : 0.5,
          precursor: typeof nom.precursorPrior === 'number' ? nom.precursorPrior : 0.4,
          fyc: typeof nom.fycPrior === 'number' ? nom.fycPrior : 0.5,
          starPower: typeof nom.starPowerPrior === 'number' ? nom.starPowerPrior : 0.4,
        };

        const workKey = nom.film || nom.work || nom.name;
        const hasSeen =
          voter.seenFilms[workKey] ||
          (roundProgress >= 0.75 && nom.visibilityTier === 1);
        const screenerPenalty = hasSeen ? 0 : -2.65;

        const fycModifier = mechanics.getFycModifier
          ? mechanics.getFycModifier(nom, merit, fycBoost, bloc)
          : merit.fyc * (fycBoost - 1.0) * (bloc.fycSusceptibility ?? 0.5) * 1.15;

        const starTerm =
          merit.starPower * (fycBoost - 1.0) * ((bloc.fycSusceptibility ?? 0.5) * 0.9);
        const precursorTerm = merit.precursor * precursorWeight * (0.65 + 0.35 * roundProgress);
        const llmDelta = (catDeltas[nom.id] || 0) * 0.55;
        const affinityTerm = blocAff[nom.id] || 0;
        const shockTerm = blocShocks[voter.blocId][nom.id] || 0;
        const jitterTerm = voter.personalJitter[nom.id] || 0;

        const parkingTerm = mechanics.getParkingTerm
          ? mechanics.getParkingTerm(
              catId,
              nom,
              ballot,
              filmAwardsCount,
              repeatFilmPenalty,
              voter,
              { cat, rankedBallot, pictureFilmByNomId }
            )
          : (filmAwardsCount[workKey] || 0) >= 1
          ? -repeatFilmPenalty * (filmAwardsCount[workKey] || 0) * 0.72
          : 0;

        const branchSnubPenalty = mechanics.getBranchSnubPenalty
          ? mechanics.getBranchSnubPenalty(catId, nom)
          : 0;

        const discourseTerm = mechanics.getDiscourseTerm
          ? mechanics.getDiscourseTerm(
              nom,
              voter,
              roundProgress,
              globalQueerWaveShock,
              enableDiscourseLayer
            )
          : 0;

        const newsShockTerm = mechanics.getNewsShockModifier
          ? mechanics.getNewsShockModifier(newsShock, voter.blocId, nom.id, roundIndex)
          : 0;

        const totalUtility =
          merit.base +
          precursorTerm +
          fycModifier +
          starTerm +
          affinityTerm +
          llmDelta +
          shockTerm +
          jitterTerm +
          screenerPenalty +
          parkingTerm +
          branchSnubPenalty +
          discourseTerm +
          newsShockTerm;

        scores.push({ id: nom.id, film: workKey, score: totalUtility });
      }

      scores.sort((a, b) => b.score - a.score);
      let chosen = scores[0];

      if (votingSystem === VOTING_SYSTEMS.PLURALITY && mechanics.applyStrategicConsolidation) {
        chosen = mechanics.applyStrategicConsolidation({
          catId,
          chosen,
          scores,
          voter,
          strategicConsolidationRate,
          roundProgress,
          enableDiscourseLayer,
          newsShock,
          rng,
        });
      }

      ballot[catId] = chosen.id;
      const gap = Math.max(0.05, chosen.score - (scores[1]?.score ?? chosen.score - 1));
      conviction[catId] = Math.min(0.99, Math.max(0.35, 1 / (1 + Math.exp(-gap * 1.1))));

      if (
        votingSystem === VOTING_SYSTEMS.NOMINATION_SLATE ||
        votingSystem === VOTING_SYSTEMS.PREFERENTIAL_IRV
      ) {
        const orderedIds = scores.map((s) => s.id);
        rankedBallot[catId] = orderedIds;
        rankedBallotsByCategory[catId].push(orderedIds);
      }

      singleChoicesByCategory[catId].push(chosen.id);
      filmAwardsCount[chosen.film] = (filmAwardsCount[chosen.film] || 0) + 1;
    }

    voterBallots.push({ voterId: voter.id, ballot, rankedBallot, conviction });
  }

  const categoryShares = {};
  const winners = {};
  const nominatedByCategory = {};
  const irvTelemetry = {};
  const nominationTelemetry = {};

  for (const cat of dataset.categories) {
    const votingSystem = resolveVotingSystem(cat, dataset, eventPlugin);
    const nomineeIds = cat.nominees.map((n) => n.id);

    if (votingSystem === VOTING_SYSTEMS.NOMINATION_SLATE) {
      const slots = cat.nominationSlots || 5;
      const slateRes = tallyNominationSlate({
        nomineeIds,
        rankedBallots: rankedBallotsByCategory[cat.id],
        slots,
      });
      categoryShares[cat.id] = slateRes.ballotMentionPct;
      winners[cat.id] = slateRes.winnerId;
      nominatedByCategory[cat.id] = slateRes.nominatedIds;
      nominationTelemetry[cat.id] = {
        slots: slateRes.slots,
        nominatedIds: slateRes.nominatedIds,
        bubbleContenders: slateRes.bubbleContenders,
        eligibleVoterCount: slateRes.totalVotes,
      };
    } else if (votingSystem === VOTING_SYSTEMS.PREFERENTIAL_IRV) {
      const irvRes = tallyPreferentialIrv({
        nomineeIds,
        rankedBallots: rankedBallotsByCategory[cat.id],
      });
      categoryShares[cat.id] = irvRes.firstRoundSharesPct;
      winners[cat.id] = irvRes.winnerId;
      irvTelemetry[cat.id] = {
        winnerId: irvRes.winnerId,
        rounds: irvRes.rounds,
        firstRoundSharesPct: irvRes.firstRoundSharesPct,
        finalRoundSharesPct: irvRes.finalRoundSharesPct,
        totalVotes: irvRes.totalVotes,
      };
    } else {
      // Standard Plurality delegated to tallyPlurality (divides strictly by eligible voters)
      const pluralityRes = tallyPlurality({
        nomineeIds,
        singleChoices: singleChoicesByCategory[cat.id],
      });
      categoryShares[cat.id] = pluralityRes.sharesPct;
      winners[cat.id] = pluralityRes.winnerId;
    }
  }

  return {
    categoryShares,
    winners,
    voterBallots,
    nominatedByCategory,
    nominationTelemetry,
    irvTelemetry,
  };
}

/**
 * Runs a fast local structural Monte Carlo rollout (e.g., 100–250 seeds) given a scenario's
 * LLM-derived bloc deltas to compute smooth win (or nomination) probabilities (0–100%).
 *
 * - For `plurality` and `preferential_irv`: probabilities per category sum to 100.0% (1.0 ± 0.001).
 * - For `nomination_slate`: per-contender nomination probabilities sum to K * 100.0% (expected slots = K).
 */
export function computeScenarioWinProbs({
  dataset,
  scenarioParams,
  llmBlocDeltas = {},
  baseSeed = 8400,
  trials = 250,
  seedStride = 37,
  enableDiscourseLayer = true,
  newsShock = 'NONE',
  eventPlugin = null,
}) {
  const winCounts = {};
  for (const cat of dataset.categories) {
    winCounts[cat.id] = {};
    for (const nom of cat.nominees) {
      winCounts[cat.id][nom.id] = 0;
    }
  }

  for (let t = 0; t < trials; t++) {
    const seed = baseSeed + t * seedStride;
    const voters = generateSyntheticVoters(dataset, seed, eventPlugin);
    const evalRes = evaluateElectorateBallots({
      dataset,
      voters,
      scenarioParams,
      llmBlocDeltas,
      seed,
      roundIndex: 3,
      enableDiscourseLayer,
      newsShock,
      eventPlugin,
    });
    for (const cat of dataset.categories) {
      const votingSystem = resolveVotingSystem(cat, dataset, eventPlugin);
      if (votingSystem === VOTING_SYSTEMS.NOMINATION_SLATE) {
        const nomIds = evalRes.nominatedByCategory?.[cat.id] || [];
        for (const id of nomIds) {
          if (id in winCounts[cat.id]) winCounts[cat.id][id] += 1;
        }
      } else {
        winCounts[cat.id][evalRes.winners[cat.id]] += 1;
      }
    }
  }

  const winProbs = {};
  for (const cat of dataset.categories) {
    winProbs[cat.id] = {};
    for (const nom of cat.nominees) {
      winProbs[cat.id][nom.id] = Number(((winCounts[cat.id][nom.id] / trials) * 100).toFixed(1));
    }
  }
  return winProbs;
}

/**
 * Builds a strictly de-biased, information-asymmetry-safe prompt for one batched LLM round.
 *
 * CRITICAL GUARDRAIL:
 * - Only public buzz (`publicBuzz`) from the previous round is ever included.
 * - `privateSecretBallot` is NEVER passed in.
 * - Zero Kalshi, Polymarket, or Gold Derby odds or outcome hints are included.
 * - For `golden-globes-2027`, preserves exact byte-for-byte output so locked replay prompt hashes match.
 */
export function buildNeutralRoundPrompt({
  dataset,
  scenario,
  roundDef,
  priorPublicBuzzOnly = [],
  enableDiscourseLayer = true,
  newsShock = 'NONE',
  eventPlugin = null,
}) {
  // Defensive runtime check: ensure callers only passed { blocId, publicBuzz }
  for (const entry of priorPublicBuzzOnly) {
    if ('privateSecretBallot' in entry || 'hiddenState' in entry || 'secretBallot' in entry) {
      throw new Error('INFORMATION_ASYMMETRY_VIOLATION: Private ballot fields cannot enter public prompt.');
    }
  }

  const mechanics = resolveMechanics(eventPlugin);
  const shocks = resolveShocks(eventPlugin);
  const eventId = eventPlugin?.manifest?.id || 'golden-globes-2027';

  const blocSummaries = dataset.blocs
    .map(
      (b) =>
        `- ${b.id} (${b.name}, ${b.share}% of electorate): ${b.neutralDescriptor} Regions: ${(b.regions || []).join(', ')}.`
    )
    .join('\n');

  const priorPublicSection =
    priorPublicBuzzOnly.length === 0
      ? eventId === 'golden-globes-2027'
        ? 'No prior public deliberation round yet; journalists have just received KPMG final ballots.'
        : 'No prior public deliberation round yet; voters have just received official ballots.'
      : priorPublicBuzzOnly
          .map((p) => `- ${p.blocId} (public screening chatter): "${p.publicBuzz}"`)
          .join('\n');

  const discourseSection = mechanics.getDiscoursePromptSection
    ? mechanics.getDiscoursePromptSection(enableDiscourseLayer)
    : '';

  const shockObj = shocks[newsShock];
  const shockSection =
    shockObj && shockObj.promptNote && roundDef.roundNumber >= 3
      ? `\nMID-RUN LATE-DECEMBER DEVELOPMENT:\n${shockObj.promptNote}\n`
      : '';

  if (eventId === 'golden-globes-2027') {
    const categorySummaries = dataset.categories
      .map((cat) => {
        const noms = cat.nominees
          .map(
            (n) =>
              `  * ${n.id}: ${n.name} (${n.film}, ${n.distributor}, ${n.totalNoms} Globe nods) — Pre-Jan 2 honors: ${n.precursors}. Notes: ${n.metrics}`
          )
          .join('\n');
        return `[${cat.id}] ${cat.name}\n${noms}`;
      })
      .join('\n\n');

    return `You are simulating Round ${roundDef.roundNumber}/4 ("${roundDef.phaseName}" — ${roundDef.dateLabel}) of voting for the 84th Annual Golden Globe Awards (ceremony Jan 10, 2027).

HARD TEMPORAL CUTOFF:
- KPMG seals all final ballots on Saturday, January 2, 2027 at 5:00 PM PST — 24 hours BEFORE Critics' Choice winners (Jan 3), Astra (Jan 6), or EFA winners (Jan 16). Do NOT reference any post-January 2 winners.

SCENARIO CONTEXT (neutral framing):
${scenario.neutralPromptContext}
${discourseSection}${shockSection}
ELECTORATE BLOCS (9 international journalist groups):
${blocSummaries}

PRIOR ROUND PUBLIC SCREENING-ROOM CHATTER (strictly public peer observations only; secret ballots are never shared):
${priorPublicSection}

ELIGIBLE NOMINEES ACROSS THE 7 CORE FILM BALLOTS:
${categorySummaries}

TASK:
Return a single valid JSON object simulating how each of the 9 blocs responds in Round ${roundDef.roundNumber}.
Rules:
1. Maintain STRICT information asymmetry:
   - "publicBuzz": 1 sharp, realistic public screening-room or trade-press remark (max 160 chars) that this bloc shares openly with peers.
   - "privateSecretBallot": 1 candid, unvarnished private ballot confession (max 190 chars) explaining what this bloc secretly marks behind the KPMG firewall — including genuine political pushback, theatrical-vs-streaming convictions, melodrama/runtime fatigue, anti-stunt cynicism, screener skips, or spread-the-wealth trades they would never admit publicly.
2. "categoryDeltas": For each of the 7 category IDs, assign numeric sentiment shift scores between -1.2 and +1.2 for the 2 to 4 nominees whose standing shifted most for that bloc in this round (omit unchanged nominees or use 0). Do NOT anchor on betting markets; reason purely from each bloc's journalistic perspective, pre-Jan 2 precursors, screener completion, cultural discourse, and cross-category ballot tradeoffs.
3. "headline": 1 concise newsroom-style headline summarizing the round's shift (max 110 chars).

Output ONLY raw JSON matching this exact structure:
{
  "headline": "string",
  "blocs": [
    {
      "blocId": "BLOC_01",
      "publicBuzz": "string",
      "privateSecretBallot": "string",
      "categoryDeltas": {
        "picture-drama": { "nominee-id": 0.4 },
        "picture-comedy": { "nominee-id": 0.3 },
        "director": { "nominee-id": 0.2 },
        "actor-drama": { "nominee-id": 0.2 },
        "actress-drama": { "nominee-id": 0.2 },
        "actor-comedy": { "nominee-id": 0.2 },
        "actress-comedy": { "nominee-id": 0.2 }
      }
    }
  ]
}`;
  }

  // Generalized event prompt for all other 2027 Awards Season events (Oscar Noms, Grammys, BAFTA, Oscars, etc.)
  const manifest = eventPlugin?.manifest || dataset.event || {};
  const categorySummaries = dataset.categories
    .map((cat) => {
      const noms = cat.nominees
        .map(
          (n) =>
            `  * ${n.id}: ${n.name} (${n.film || n.work || 'TBD'}, ${n.distributor || n.label || 'TBD'}) — Pre-cutoff honors: ${n.precursors || 'TBD'}. Notes: ${n.metrics || 'TBD'}`
        )
        .join('\n');
      return `[${cat.id}] ${cat.name}\n${noms}`;
    })
    .join('\n\n');

  const exampleCatDeltas = dataset.categories
    .map((c) => `        "${c.id}": { "contender-id": 0.2 }`)
    .join(',\n');

  return `You are simulating Round ${roundDef.roundNumber}/4 ("${roundDef.phaseName}" — ${roundDef.dateLabel}) of voting for ${manifest.title || manifest.name || eventId} (voting system: ${manifest.votingSystem || 'plurality'}).

HARD TEMPORAL CUTOFF:
- Official ballots lock at ${manifest.ballotLockUtc || manifest.ballotCutoff || 'ballot lock cutoff'}. Do NOT reference any post-cutoff winners, leaks, or future ceremony results.

SCENARIO CONTEXT (neutral framing):
${scenario.neutralPromptContext}
${discourseSection}${shockSection}
ELECTORATE BLOCS (${dataset.blocs.length} voting groups):
${blocSummaries}

PRIOR ROUND PUBLIC CHATTER (strictly public peer observations only; secret ballots are never shared):
${priorPublicSection}

ELIGIBLE CONTENDERS ACROSS ${dataset.categories.length} CATEGORIES:
${categorySummaries}

TASK:
Return a single valid JSON object simulating how each of the ${dataset.blocs.length} blocs responds in Round ${roundDef.roundNumber}.
Rules:
1. Maintain STRICT information asymmetry:
   - "publicBuzz": 1 realistic public industry remark (max 160 chars) shared openly with peers.
   - "privateSecretBallot": 1 candid private ballot confession (max 190 chars) explaining how this bloc privately ranks or marks its ballot behind the audit firewall.
2. "categoryDeltas": For each category ID, assign numeric sentiment shift scores between -1.2 and +1.2 for the 2 to 4 contenders whose standing shifted most for that bloc. Do NOT anchor on betting markets; reason purely from each bloc's voter perspective, verified pre-cutoff precursors, and ballot tradeoffs.
3. "headline": 1 concise newsroom-style headline summarizing the round's shift (max 110 chars).

Output ONLY raw JSON matching this exact structure:
{
  "headline": "string",
  "blocs": [
    {
      "blocId": "${dataset.blocs[0]?.id || 'BLOC_01'}",
      "publicBuzz": "string",
      "privateSecretBallot": "string",
      "categoryDeltas": {
${exampleCatDeltas}
      }
    }
  ]
}`;
}

/** Simple deterministic string hash for prompt audit trail */
export function hashString(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv1a_${(h >>> 0).toString(16).padStart(8, '0')}`;
}
