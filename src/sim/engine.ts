import { GLOBES_DATA, getBloc, getCategory } from '../data/globes2027';
import type {
  BlocId,
  CategoryId,
  ReplaySeed,
  ScenarioId,
  SimulationRound,
  SyntheticVoter,
} from './types';
// @ts-expect-error Pure ESM shared core module
import { createRng, evaluateElectorateBallots, generateSyntheticVoters } from '../../shared/sim-core.mjs';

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

  // Carefully curated 6-node constellation inside the canvas (leaving top-left HUD & bottom strip clean)
  const anchors: Array<[number, number]> = [
    [0.34, 0.44], // #1 Leader — commanding left-center stage
    [0.68, 0.42], // #2 Primary Challenger — dramatic face-off right-center
    [0.24, 0.74], // #3 Dark horse
    [0.52, 0.77], // #4 Contender
    [0.78, 0.72], // #5 Contender
    [0.52, 0.21], // #6 Outlier / top arc
  ];

  // Keep consistent spatial positions based on initial rank or current rank?
  // Using sorted-by-share order makes the #1 vs #2 showdown immediately readable on Frame 1!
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

/**
 * Hydrates 200 synthetic voter agents with ballot picks, procedural whispers,
 * and observer-only secret ballot notes from a batched LLM round snapshot.
 * Zero per-voter LLM calls (Hybrid LLM + Procedural Architecture).
 */
export function buildHydratedVoters(
  replay: ReplaySeed,
  roundIndex: number,
  scenarioId: ScenarioId,
  width: number,
  height: number,
  previousVoters?: SyntheticVoter[]
): SyntheticVoter[] {
  const scenario = GLOBES_DATA.scenarios.find((s) => s.id === scenarioId) ?? GLOBES_DATA.scenarios[0];
  const clampedRound = Math.max(0, Math.min(replay.rounds.length - 1, roundIndex));
  const round: SimulationRound = replay.rounds[clampedRound];

  const llmBlocDeltas: Record<string, Record<string, Record<string, number>>> = {};
  const blocSnapshotMap = new Map<BlocId, (typeof round.blocSnapshots)[number]>();
  for (const snap of round.blocSnapshots) {
    blocSnapshotMap.set(snap.blocId, snap);
    llmBlocDeltas[snap.blocId] = snap.categoryDeltas;
  }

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
      publicWhisper: snap?.publicBuzz ?? `${bloc.shortName} correspondents trading notes after screenings.`,
      privateNote: snap?.privateSecretBallot ?? 'Marking ballot privately ahead of Jan 2 KPMG lock.',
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
 * between Swarm Win % and Kalshi %; highlights positive or negative edge cleanly).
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
    deltaVsKalshi: Number(((swarmWinProbs[cat.nominees[0].id] ?? 0) - cat.nominees[0].kalshi).toFixed(1)),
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
