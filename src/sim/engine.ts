import { GLOBES_DATA, getBloc, getCategory } from '../data/globes2027';
import type {
  BlocId,
  CategoryId,
  NewsShockId,
  ReplaySeed,
  ScenarioId,
  SimulationRound,
  SyntheticVoter,
} from './types';
// @ts-expect-error Pure ESM shared core module
import { NEWS_SHOCKS, computeScenarioWinProbs, createRng, evaluateElectorateBallots, generateSyntheticVoters } from '../../shared/sim-core.mjs';

export interface NomineeClusterNode {
  nomineeId: string;
  name: string;
  film: string;
  x: number;
  y: number;
  targetRadius: number;
  sharePct: number;
  kalshiPct: number;
  polymarketPct: number | null;
  isLeader: boolean;
}

export interface NewsShockOption {
  id: NewsShockId;
  shortLabel: string;
  label: string;
  headline: string | null;
}

export const NEWS_SHOCK_OPTIONS: NewsShockOption[] = [
  NEWS_SHOCKS.NONE,
  NEWS_SHOCKS.CRUISE_CONFIRMS,
  NEWS_SHOCKS.CHILE_OPED_BACKLASH,
  NEWS_SHOCKS.THEATRICAL_MANIFESTO,
  NEWS_SHOCKS.MELODRAMA_PILEON,
];

/**
 * Computes clean orbital cluster anchor coordinates for the 6 nominees of a category
 * inside a normalized [0..1] x [0..1] canvas viewport so the 16:9 left pane stays
 * uncluttered and balanced with clear cluster separation.
 */
export function computeClusterLayout(
  categoryId: CategoryId,
  shares: Record<string, number>,
  width: number,
  height: number
): NomineeClusterNode[] {
  const cat = getCategory(categoryId);
  const sorted = [...cat.nominees].sort(
    (a, b) => (shares[b.id] ?? 0) - (shares[a.id] ?? 0)
  );
  const leaderId = sorted[0]?.id;

  const anchors: Array<[number, number]> = [
    [0.34, 0.44],
    [0.68, 0.42],
    [0.24, 0.74],
    [0.52, 0.77],
    [0.78, 0.72],
    [0.52, 0.21],
  ];

  return sorted.map((nom, idx) => {
    const [nx, ny] = anchors[idx] ?? [0.5, 0.5];
    const sharePct = shares[nom.id] ?? 0;
    const baseRadius = Math.max(30, Math.min(82, 28 + Math.sqrt(sharePct) * 6.4));
    return {
      nomineeId: nom.id,
      name: nom.name,
      film: nom.film,
      x: nx * width,
      y: ny * height,
      targetRadius: baseRadius,
      sharePct,
      kalshiPct: nom.kalshi,
      polymarketPct: nom.polymarket,
      isLeader: nom.id === leaderId,
    };
  });
}

const OUTLET_VOICES: Record<BlocId, string[]> = {
  BLOC_01: ['Madrid Desk', 'CDMX Bureau', 'Buenos Aires', 'Sao Paulo', 'Bogota'],
  BLOC_02: ['Paris Critique', 'Berlin Feuilleton', 'Rome Cinema', 'Brussels', 'Amsterdam'],
  BLOC_03: ['Beverly Hills Vet', 'Sunset Blvd Desk', 'West Hollywood', 'Century City'],
  BLOC_04: ['Seoul Film Desk', 'Tokyo Cinema', 'Taipei Critics', 'Manila Press'],
  BLOC_05: ['London Screen', 'Dublin Review', 'Toronto Beat', 'Sydney Arts'],
  BLOC_06: ['Oslo Film', 'Bucharest Desk', 'Warsaw Critique', 'Stockholm Arts'],
  BLOC_07: ['Cairo Cinema', 'Dubai Arts', 'Tel Aviv Press', 'Lagos Film'],
  BLOC_08: ['Global Box Office', 'Red Carpet Wire', 'Streaming Pulse', 'Pop Desk'],
  BLOC_09: ['NYC Indie Wire', 'LA Festival Beat', 'Gotham Desk'],
};

function accumulateReplayDeltas(replay: ReplaySeed, upToRound: number) {
  const cumulativeDeltas: Record<string, Record<string, Record<string, number>>> = {};
  const maxIdx = Math.max(0, Math.min(replay.rounds.length - 1, upToRound));
  for (let r = 0; r <= maxIdx; r++) {
    for (const snap of replay.rounds[r].blocSnapshots) {
      if (!cumulativeDeltas[snap.blocId]) cumulativeDeltas[snap.blocId] = {};
      for (const [catId, nomDeltas] of Object.entries(snap.categoryDeltas)) {
        if (!cumulativeDeltas[snap.blocId][catId]) cumulativeDeltas[snap.blocId][catId] = {};
        for (const [nomId, val] of Object.entries(nomDeltas)) {
          const prev = cumulativeDeltas[snap.blocId][catId][nomId] || 0;
          cumulativeDeltas[snap.blocId][catId][nomId] = Number(
            Math.max(-1.4, Math.min(1.4, prev * 0.45 + val)).toFixed(3)
          );
        }
      }
    }
  }
  return cumulativeDeltas;
}

/**
 * Dynamically re-evaluates a replay seed under an injected Dec 26-Jan 1 News Shock
 * (or v1.0/v1.1 discourse toggle) at $0.00 cost in the browser so Rounds 3 & 4
 * and win probabilities react instantaneously.
 */
export function applyNewsShockToReplay(
  baseReplay: ReplaySeed,
  scenarioId: ScenarioId,
  newsShock: NewsShockId,
  enableDiscourseLayer = true
): ReplaySeed {
  if (
    newsShock === 'NONE' &&
    enableDiscourseLayer === (baseReplay.enableDiscourseLayer ?? true)
  ) {
    return baseReplay;
  }

  const scenario =
    GLOBES_DATA.scenarios.find((s) => s.id === scenarioId) ?? GLOBES_DATA.scenarios[0];
  const baseVoters = generateSyntheticVoters(GLOBES_DATA, baseReplay.seed);
  const shockMeta = NEWS_SHOCKS[newsShock];

  const updatedRounds: SimulationRound[] = baseReplay.rounds.map((round, rIdx) => {
    if (rIdx < 2 && enableDiscourseLayer === (baseReplay.enableDiscourseLayer ?? true)) {
      return round;
    }
    const cumulativeDeltas = accumulateReplayDeltas(baseReplay, rIdx);
    const evalRes = evaluateElectorateBallots({
      dataset: GLOBES_DATA,
      voters: baseVoters,
      scenarioParams: scenario.params,
      llmBlocDeltas: cumulativeDeltas,
      seed: baseReplay.seed,
      roundIndex: rIdx,
      enableDiscourseLayer,
      newsShock,
    }) as { categoryShares: Record<CategoryId, Record<string, number>> };

    const headline =
      rIdx === 2 && shockMeta?.headline
        ? shockMeta.headline
        : round.headline;

    return {
      ...round,
      headline,
      categoryShares: evalRes.categoryShares,
    };
  });

  const finalDeltas = accumulateReplayDeltas(baseReplay, baseReplay.rounds.length - 1);
  const shockTrials = 140;
  const scenarioWinProbs = computeScenarioWinProbs({
    dataset: GLOBES_DATA,
    scenarioParams: scenario.params,
    llmBlocDeltas: finalDeltas,
    baseSeed: baseReplay.seed * 10,
    trials: shockTrials,
    enableDiscourseLayer,
    newsShock,
  }) as Record<CategoryId, Record<string, number>>;

  return {
    ...baseReplay,
    enableDiscourseLayer,
    newsShock,
    winProbTrials: shockTrials,
    rounds: updatedRounds,
    scenarioWinProbs,
  };
}

/**
 * Hydrates 200 synthetic voter agents with ballot picks, procedural whispers,
 * and observer-only secret ballot notes from a batched LLM round snapshot.
 */
export function buildHydratedVoters(
  replay: ReplaySeed,
  roundIndex: number,
  scenarioId: ScenarioId,
  width: number,
  height: number,
  previousVoters?: SyntheticVoter[],
  newsShock: NewsShockId = 'NONE',
  enableDiscourseLayer = true
): SyntheticVoter[] {
  const scenario =
    GLOBES_DATA.scenarios.find((s) => s.id === scenarioId) ?? GLOBES_DATA.scenarios[0];
  const clampedRound = Math.max(0, Math.min(replay.rounds.length - 1, roundIndex));
  const round: SimulationRound = replay.rounds[clampedRound];

  const blocSnapshotMap = new Map<BlocId, (typeof round.blocSnapshots)[number]>();
  for (const snap of round.blocSnapshots) {
    blocSnapshotMap.set(snap.blocId, snap);
  }
  const llmBlocDeltas = accumulateReplayDeltas(replay, clampedRound);

  const baseVoters = generateSyntheticVoters(GLOBES_DATA, replay.seed) as Array<{
    id: string;
    handle: string;
    outletRegion: string;
    blocId: BlocId;
    blocColor: string;
    seenFilms: Record<string, boolean>;
    personalJitter: Record<string, number>;
  }>;

  const evalResult = evaluateElectorateBallots({
    dataset: GLOBES_DATA,
    voters: baseVoters,
    scenarioParams: scenario.params,
    llmBlocDeltas,
    seed: replay.seed,
    roundIndex: clampedRound,
    enableDiscourseLayer,
    newsShock,
  }) as {
    voterBallots: Array<{
      voterId: string;
      ballot: Record<CategoryId, string>;
      conviction: Record<CategoryId, number>;
    }>;
  };

  const ballotMap = new Map(evalResult.voterBallots.map((vb) => [vb.voterId, vb]));
  const rng = createRng(replay.seed + clampedRound * 41);

  return baseVoters.map((v, idx) => {
    const prev = previousVoters?.[idx];
    const snap = blocSnapshotMap.get(v.blocId);
    const vb = ballotMap.get(v.id);
    const bloc = getBloc(v.blocId);
    const desks = OUTLET_VOICES[v.blocId] ?? [v.outletRegion];
    const desk = desks[idx % desks.length];

    const angle = rng() * Math.PI * 2;
    const dist = 40 + rng() * Math.min(width, height) * 0.34;

    return {
      id: v.id,
      handle: `${desk} · #${idx + 1}`,
      outletRegion: v.outletRegion,
      blocId: v.blocId,
      blocColor: bloc.color,
      seenFilms: v.seenFilms,
      personalJitter: v.personalJitter,
      currentBallot: vb?.ballot ?? ({} as Record<CategoryId, string>),
      conviction: vb?.conviction ?? ({} as Record<CategoryId, number>),
      publicWhisper:
        snap?.publicBuzz ?? `${bloc.shortName} correspondents trading notes after screenings.`,
      privateNote:
        snap?.privateSecretBallot ?? 'Marking ballot privately ahead of Jan 2 KPMG lock.',
      x: prev ? prev.x : width * 0.5 + Math.cos(angle) * dist,
      y: prev ? prev.y : height * 0.5 + Math.sin(angle) * dist,
      vx: prev ? prev.vx : (rng() - 0.5) * 1.4,
      vy: prev ? prev.vy : (rng() - 0.5) * 1.4,
      radius: 4.3 + (idx % 3) * 0.65,
      phaseOffset: prev ? prev.phaseOffset : rng() * Math.PI * 2,
    };
  });
}

/**
 * Computes the #1 Contrarian Edge in a category (largest absolute divergence
 * between Swarm Win % and Kalshi %).
 */
export function computeContrarianEdge(
  categoryId: CategoryId,
  swarmWinProbs: Record<string, number>
) {
  const cat = getCategory(categoryId);
  let best = {
    nomineeId: cat.nominees[0].id,
    nomineeName: cat.nominees[0].name,
    film: cat.nominees[0].film,
    swarmPct: swarmWinProbs[cat.nominees[0].id] ?? 0,
    kalshiPct: cat.nominees[0].kalshi,
    polymarketPct: cat.nominees[0].polymarket,
    deltaVsKalshi: Number(
      ((swarmWinProbs[cat.nominees[0].id] ?? 0) - cat.nominees[0].kalshi).toFixed(1)
    ),
  };

  for (const nom of cat.nominees) {
    const swarmPct = swarmWinProbs[nom.id] ?? 0;
    const delta = Number((swarmPct - nom.kalshi).toFixed(1));
    if (Math.abs(delta) > Math.abs(best.deltaVsKalshi)) {
      best = {
        nomineeId: nom.id,
        nomineeName: nom.name,
        film: nom.film,
        swarmPct,
        kalshiPct: nom.kalshi,
        polymarketPct: nom.polymarket,
        deltaVsKalshi: delta,
      };
    }
  }
  return best;
}
