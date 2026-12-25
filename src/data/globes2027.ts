import rawData from '../../data/globes2027.json';
import type { GlobesDataset, CategoryConfig, CategoryId, ScenarioConfig, ScenarioId, VoterBloc, BlocId } from '../sim/types';

export const GLOBES_DATA = rawData as GlobesDataset;

export function getCategory(id: CategoryId): CategoryConfig {
  const found = GLOBES_DATA.categories.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown category: ${id}`);
  return found;
}

export function getScenario(id: ScenarioId): ScenarioConfig {
  const found = GLOBES_DATA.scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}

export function getBloc(id: BlocId): VoterBloc {
  const found = GLOBES_DATA.blocs.find((b) => b.id === id);
  if (!found) throw new Error(`Unknown bloc: ${id}`);
  return found;
}
