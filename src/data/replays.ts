import baselineConsensus from '../../data/replays/baseline-consensus.json';
import heavyPrecursorMomentum from '../../data/replays/heavy-precursor-momentum.json';
import internationalBlocSplit from '../../data/replays/international-bloc-split.json';
import starPowerFycSurge from '../../data/replays/star-power-fyc-surge.json';
import sweepV10 from '../../public/data/sweep_v1_0.json';
import sweepV11 from '../../public/data/sweep_v1_1.json';
import sweepV12 from '../../public/data/sweep_v1_2_n100.json';
import type { ReplaySeed, ScenarioId, SweepBenchmark } from '../sim/types';

export const PREBAKED_REPLAYS: Record<ScenarioId, ReplaySeed> = {
  'baseline-consensus': baselineConsensus as unknown as ReplaySeed,
  'heavy-precursor-momentum': heavyPrecursorMomentum as unknown as ReplaySeed,
  'international-bloc-split': internationalBlocSplit as unknown as ReplaySeed,
  'star-power-fyc-surge': starPowerFycSurge as unknown as ReplaySeed,
};

export const SWEEP_V1_0: SweepBenchmark = sweepV10 as unknown as SweepBenchmark;
export const SWEEP_V1_1: SweepBenchmark = sweepV11 as unknown as SweepBenchmark;
export const SWEEP_V1_2: SweepBenchmark = sweepV12 as unknown as SweepBenchmark;
export const SWEEP_BENCHMARK: SweepBenchmark = SWEEP_V1_2;
