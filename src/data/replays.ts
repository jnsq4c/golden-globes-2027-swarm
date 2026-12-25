import baselineConsensus from '../../data/replays/baseline-consensus.json';
import heavyPrecursorMomentum from '../../data/replays/heavy-precursor-momentum.json';
import internationalBlocSplit from '../../data/replays/international-bloc-split.json';
import starPowerFycSurge from '../../data/replays/star-power-fyc-surge.json';
import sweepResults from '../../benchmarks/sweep-results.json';
import type { ReplaySeed, ScenarioId, SweepBenchmark } from '../sim/types';

export const PREBAKED_REPLAYS: Record<ScenarioId, ReplaySeed> = {
  'baseline-consensus': baselineConsensus as unknown as ReplaySeed,
  'heavy-precursor-momentum': heavyPrecursorMomentum as unknown as ReplaySeed,
  'international-bloc-split': internationalBlocSplit as unknown as ReplaySeed,
  'star-power-fyc-surge': starPowerFycSurge as unknown as ReplaySeed,
};

export const SWEEP_BENCHMARK: SweepBenchmark =
  sweepResults as unknown as SweepBenchmark;
