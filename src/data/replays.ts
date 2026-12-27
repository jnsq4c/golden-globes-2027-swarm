import baselineConsensus from '../../data/replays/baseline-consensus.json';
import sweepV10 from '../../public/data/sweep_v1_0.json';
import sweepV11 from '../../public/data/sweep_v1_1.json';
import sweepV12 from '../../public/data/sweep_v1_2_n100.json';
import type { ReplaySeed, ScenarioId, SweepBenchmark } from '../sim/types';

export const BASELINE_REPLAY: ReplaySeed = baselineConsensus as unknown as ReplaySeed;

const replayCache: Partial<Record<ScenarioId, ReplaySeed>> = {
  'baseline-consensus': BASELINE_REPLAY,
};

export async function loadPrebakedReplay(scenarioId: ScenarioId): Promise<ReplaySeed> {
  const cached = replayCache[scenarioId];
  if (cached) return cached;

  let mod: { default: unknown };
  switch (scenarioId) {
    case 'heavy-precursor-momentum':
      mod = await import('../../data/replays/heavy-precursor-momentum.json');
      break;
    case 'international-bloc-split':
      mod = await import('../../data/replays/international-bloc-split.json');
      break;
    case 'star-power-fyc-surge':
      mod = await import('../../data/replays/star-power-fyc-surge.json');
      break;
    default:
      return BASELINE_REPLAY;
  }

  const seed = mod.default as ReplaySeed;
  replayCache[scenarioId] = seed;
  return seed;
}

export const SWEEP_V1_0: SweepBenchmark = sweepV10 as unknown as SweepBenchmark;
export const SWEEP_V1_1: SweepBenchmark = sweepV11 as unknown as SweepBenchmark;
export const SWEEP_V1_2: SweepBenchmark = sweepV12 as unknown as SweepBenchmark;
export const SWEEP_BENCHMARK: SweepBenchmark = SWEEP_V1_2;
