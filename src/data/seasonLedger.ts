import rawLedger from '../../public/data/season-ledger.json';
import rawGlobesLock from '../../public/data/locks/golden-globes-2027-lock.json';
import rawGrammysLock from '../../public/data/locks/grammys-2027-lock.json';
// @ts-expect-error Pure ESM event registry module
import { EVENT_PLUGINS, SEASON_2027_TIMELINE } from '../../events/registry.mjs';

export type SeasonViewId =
  | 'golden-globes-2027'
  | 'oscar-noms-2027'
  | 'grammys-2027'
  | 'season-scoreboard';

export type EventLifecycleStatus = 'LOCKED' | 'SCAFFOLD' | 'UPCOMING' | 'SETTLED';

export interface LockReceipt {
  schemaVersion: string;
  eventId: string;
  title: string;
  shortLabel: string;
  votingSystem: 'plurality' | 'nomination_slate' | 'preferential_irv';
  status: EventLifecycleStatus;
  simVersion: string;
  model: string;
  runs: number;
  scenarioId: string;
  ballotLockUtc: string;
  settlementUtc: string;
  lockedAtUtc: string;
  gitCommitSha: string;
  sourceSweepPath: string;
  sha256: string;
  preLockCalibration: {
    maeVsKalshi: number;
    brierVsKalshi: number;
  } | null;
  lockedProbabilities: Record<string, Record<string, number>>;
  preLockMarketQuotes: Record<
    string,
    {
      shortName: string;
      nominees: Record<
        string,
        {
          name: string;
          kalshiPct: number | null;
          polymarketPct: number | null;
        }
      >;
    }
  > | null;
  categoryMeta: Record<
    string,
    {
      name: string;
      shortName: string;
      votingSystem: string;
      nominationSlots: number | null;
      nominees: Array<{ id: string; name: string; film: string }>;
    }
  >;
}

export interface SeasonLedgerEventEntry {
  eventId: string;
  title: string;
  shortLabel: string;
  votingSystem: string;
  ballotLockUtc: string;
  settlementUtc: string;
  status: EventLifecycleStatus;
  marketCount: number;
  lockReceiptPath: string | null;
  lockSha256: string | null;
  lockedAtUtc: string | null;
  gitCommitSha: string | null;
  simVersion?: string;
  model?: string;
  runs?: number;
  preLockCalibration: {
    maeVsKalshi: number;
    brierVsKalshi: number;
  } | null;
  settlement: {
    settledAtUtc: string;
    settledMarketsCount: number;
    realizedBrier: { swarm: number | null; kalshi: number | null; polymarket: number | null };
    realizedLogLoss: { swarm: number | null; kalshi: number | null; polymarket: number | null };
    contrarianEdges: { total: number; wins: number; hitRatePct: number | null };
    paperTradeBacktest: {
      paperBacktestOnly: true;
      tradesCount: number;
      flatUnitPnl: number;
      flatUnitRoiPct: number | null;
      quarterKellyPnl: number;
      quarterKellyRoiPct: number | null;
    };
    perCategory: Record<
      string,
      {
        officialWinners: string[];
        realizedBrier: { swarm: number | null; kalshi: number | null; polymarket: number | null };
      }
    >;
  } | null;
}

export interface SeasonLedger {
  schemaVersion: string;
  season: string;
  targetSettledMarkets: number;
  updatedAtUtc: string;
  cumulative: {
    settledEventsCount: number;
    lockedEventsCount: number;
    settledMarketsCount: number;
    lockedMarketsCount: number;
    realizedBrier: { swarm: number | null; kalshi: number | null; polymarket: number | null };
    realizedLogLoss: { swarm: number | null; kalshi: number | null; polymarket: number | null };
    contrarianEdges: { total: number; wins: number; hitRatePct: number | null };
    paperTradeBacktest: {
      paperBacktestOnly: true;
      flatUnitRoiPct: number | null;
      flatUnitPnl: number;
      quarterKellyRoiPct: number | null;
      quarterKellyPnl: number;
      tradesCount: number;
    };
  };
  events: Record<string, SeasonLedgerEventEntry>;
}

export interface EventPluginSummary {
  id: string;
  manifest: {
    id: string;
    title: string;
    shortLabel: string;
    votingSystem: string;
    electorateSize: number;
    electorateReported: string;
    ballotLockUtc: string;
    settlementUtc: string;
    ceremonyDate: string;
    venue: string;
    status: EventLifecycleStatus;
    activeVersion: string;
    marketCount: number;
  };
  electorate: {
    blocs: Array<{
      id: string;
      name: string;
      shortName: string;
      share: number;
      voterCount: number;
      color: string;
      branch?: string;
      genre?: string;
      neutralDescriptor: string;
      publicBeat: string;
    }>;
  };
  categories: {
    causalCutoffUtc: string;
    categories: Array<{
      id: string;
      name: string;
      shortName: string;
      marqueeGroup: string;
      votingSystem?: string;
      nominationSlots?: number;
      eligibleBranches?: string[];
      nominees: Array<{ id: string; name: string; film?: string; status?: string }>;
    }>;
  };
  shocks: Record<string, { id: string; shortLabel: string; label: string; headline: string | null }>;
}

export const SEASON_LEDGER = rawLedger as unknown as SeasonLedger;
export const LOCK_RECEIPTS: Record<string, LockReceipt> = {
  'golden-globes-2027': rawGlobesLock as unknown as LockReceipt,
  'grammys-2027': rawGrammysLock as unknown as LockReceipt,
};
export const TIMELINE_EVENTS = SEASON_2027_TIMELINE as Array<{
  id: string;
  title: string;
  shortLabel: string;
  votingSystem: string;
  ballotLockUtc: string;
  settlementUtc: string;
  venue: string;
  status: EventLifecycleStatus;
  marketCount: number;
}>;
export const CONFIGURED_EVENT_PLUGINS = EVENT_PLUGINS as Record<string, EventPluginSummary>;
