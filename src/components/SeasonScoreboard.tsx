import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Copy,
  FileKey2,
  GitCommit,
  Lock,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  CONFIGURED_EVENT_PLUGINS,
  LOCK_RECEIPTS,
  SEASON_LEDGER,
  TIMELINE_EVENTS,
  type EventLifecycleStatus,
  type LockReceipt,
  type SeasonViewId,
} from '../data/seasonLedger';
import { InfoTooltip } from './InfoTooltip';

interface SeasonScoreboardProps {
  onSelectEventView: (view: SeasonViewId) => void;
}

function formatPtShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return `${d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'America/Los_Angeles',
    })} PT`;
  } catch {
    return iso;
  }
}

function statusPillClass(status: EventLifecycleStatus): string {
  switch (status) {
    case 'SETTLED':
      return 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200';
    case 'LOCKED':
      return 'border-[#E5B94E]/50 bg-[#382B14] text-[#FFF2C2]';
    case 'SCAFFOLD':
      return 'border-amber-400/35 bg-amber-500/12 text-amber-200';
    default:
      return 'border-[rgba(218,179,98,0.18)] bg-[#211B16] text-[#9E8F7D]';
  }
}

function statusExplanation(status: EventLifecycleStatus): string {
  switch (status) {
    case 'SETTLED':
      return 'Official ceremony winners are published and scored against our locked pre-cutoff forecast.';
    case 'LOCKED':
      return 'Pre-ceremony N=100 forecast is cryptographically sealed (SHA-256) before voting closes — open to explore.';
    case 'SCAFFOLD':
      return 'Electorate, voting rules, and contender dossier are staged for pre-cutoff verification before locking.';
    default:
      return 'Upcoming 2027 Q1 awards show queued on the season calendar; dossier opens closer to nominations.';
  }
}

function votingSystemMeta(vs: string): { shortLabel: string; explanation: string } {
  if (vs === 'nomination_slate') {
    return {
      shortLabel: 'Branch Slate',
      explanation:
        'Each Academy branch nominates 5 contenders in its craft; all branches nominate up to 10 films for Best Picture.',
    };
  }
  if (vs === 'preferential_irv') {
    return {
      shortLabel: 'Preferential IRV',
      explanation:
        'Instant-Runoff Voting: voters rank films 1–10; lowest-ranked contenders are eliminated and ballots redistribute until one passes 50%.',
    };
  }
  return {
    shortLabel: 'Plurality',
    explanation:
      'Single-choice plurality: each voter picks 1 contender per category and the highest vote total wins.',
  };
}

function formatSimVersion(version: string): string {
  return version.replace(/-dossier$/i, '');
}

export const SeasonScoreboard: React.FC<SeasonScoreboardProps> = ({
  onSelectEventView,
}) => {
  const [selectedEventFilter, setSelectedEventFilter] = useState<string>('ALL');
  const [activeReceipt, setActiveReceipt] = useState<LockReceipt | null>(null);
  const [copiedSha, setCopiedSha] = useState<boolean>(false);

  // Close SHA-256 Lock Receipt modal on Escape
  useEffect(() => {
    if (!activeReceipt) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveReceipt(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeReceipt]);

  const ledger = SEASON_LEDGER;
  const cum = ledger.cumulative;

  const lockedReceiptsList = useMemo(() => Object.values(LOCK_RECEIPTS), []);

  // Derive the next unsettled ceremony date in US Pacific Time so KPI 1, KPI 2, and Timeline match 100%
  const nextSettlementDateLabel = useMemo(() => {
    const nextEvent = TIMELINE_EVENTS.find((ev) => {
      const status = ledger.events[ev.id]?.status ?? ev.status;
      return status !== 'SETTLED';
    });
    return nextEvent ? formatPtShortDate(nextEvent.settlementUtc) : 'Jan 10 PT';
  }, [ledger.events]);

  // Build per-category calibration rows across all locked/settled events
  const calibrationRows = useMemo(() => {
    const rows: Array<{
      eventId: string;
      eventLabel: string;
      status: EventLifecycleStatus;
      categoryId: string;
      categoryName: string;
      leaderName: string;
      leaderFilm: string;
      swarmPct: number;
      kalshiPct: number | null;
      polymarketPct: number | null;
      edgePp: number | null;
      hasMarketQuote: boolean;
      topEdgeLabel: string;
      isContrarian: boolean;
    }> = [];

    for (const receipt of lockedReceiptsList) {
      if (selectedEventFilter !== 'ALL' && receipt.eventId !== selectedEventFilter) {
        continue;
      }
      const ledgerEntry = ledger.events[receipt.eventId];
      const status: EventLifecycleStatus = ledgerEntry?.status ?? receipt.status;

      for (const [catId, probs] of Object.entries(receipt.lockedProbabilities)) {
        const meta = receipt.categoryMeta[catId];
        const quotes = receipt.preLockMarketQuotes?.[catId]?.nominees || {};
        const sortedNoms = [...(meta?.nominees || [])].sort(
          (a, b) => (probs[b.id] ?? 0) - (probs[a.id] ?? 0)
        );
        const leader = sortedNoms[0];
        if (!leader) continue;

        const swarmPct = probs[leader.id] ?? 0;
        const kalshiPct = quotes[leader.id]?.kalshiPct ?? null;
        const polymarketPct = quotes[leader.id]?.polymarketPct ?? null;
        const edgePp =
          kalshiPct !== null ? Number((swarmPct - kalshiPct).toFixed(1)) : null;

        // Check whether ANY nominee in this category has a pre-lock Kalshi quote
        let hasAnyKalshiQuote = false;
        let maxAbsEdge = 0;
        let maxEdgeNom = leader.name;
        for (const nom of sortedNoms) {
          const k = quotes[nom.id]?.kalshiPct;
          if (typeof k === 'number') {
            const diff = Number(((probs[nom.id] ?? 0) - k).toFixed(1));
            if (!hasAnyKalshiQuote || Math.abs(diff) > Math.abs(maxAbsEdge)) {
              maxAbsEdge = diff;
              maxEdgeNom = nom.name;
            }
            hasAnyKalshiQuote = true;
          }
        }

        const topEdgeLabel = !hasAnyKalshiQuote
          ? 'No market quote'
          : maxAbsEdge === 0
          ? 'Aligned (0.0pp)'
          : `${maxEdgeNom} (${maxAbsEdge > 0 ? '+' : ''}${maxAbsEdge.toFixed(1)}pp)`;

        rows.push({
          eventId: receipt.eventId,
          eventLabel: receipt.shortLabel,
          status,
          categoryId: catId,
          categoryName: meta?.shortName || catId,
          leaderName: leader.name,
          leaderFilm: leader.film,
          swarmPct,
          kalshiPct,
          polymarketPct,
          edgePp,
          hasMarketQuote: hasAnyKalshiQuote,
          topEdgeLabel,
          isContrarian: hasAnyKalshiQuote && Math.abs(maxAbsEdge) >= 5.0,
        });
      }
    }

    return rows;
  }, [lockedReceiptsList, selectedEventFilter, ledger.events]);

  const contrarianPendingCount = useMemo(
    () => calibrationRows.filter((r) => r.isContrarian && r.status !== 'SETTLED').length,
    [calibrationRows]
  );

  const preLockBrier =
    LOCK_RECEIPTS['golden-globes-2027']?.preLockCalibration?.brierVsKalshi ?? 0.0046;
  const preLockMae =
    LOCK_RECEIPTS['golden-globes-2027']?.preLockCalibration?.maeVsKalshi ?? 5.01;

  const handleCopySha = (sha: string) => {
    void navigator.clipboard?.writeText(sha);
    setCopiedSha(true);
    window.setTimeout(() => setCopiedSha(false), 1800);
  };

  return (
    <main className="mx-auto flex w-full max-w-[1800px] flex-1 flex-col gap-4 px-4 py-4 lg:px-6 lg:py-6">
      {/* TOP KPI STRIP (4 Compact Gala Cards) */}
      <section
        aria-label="2027 Season Calibration KPIs"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4"
      >
        {/* KPI 1: Settled Markets */}
        <div className="m3e-gala-hero-card flex flex-col justify-between p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <span className="font-eyebrow text-[11px] font-semibold text-[#D4C8B8]">
                Settled Markets
              </span>
              <InfoTooltip
                title="Settled Markets"
                content="Categories whose official ceremony winners have been announced and scored against our cryptographically locked pre-ceremony forecasts."
                ariaLabel="Explain Settled Markets"
                align="left"
              />
            </div>
            <Award className="h-4 w-4 shrink-0 text-[#E5B94E]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-hero-numeral tabular-nums text-[28px] leading-none text-[#FFF2C2]">
              {cum.settledMarketsCount}
            </span>
            <span className="font-mono-tabular tabular-nums text-[12px] text-[#B8AA98]">
              / {ledger.targetSettledMarkets}+ Target
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#B8AA98]">
            <span className="rounded-full border border-[#E5B94E]/35 bg-[#2C241D] px-2.5 py-0.5 font-mono-tabular tabular-nums text-[11px] font-semibold text-[#F5DF9F]">
              {cum.lockedMarketsCount} Locked Pre-Ceremony
            </span>
            <span className="whitespace-nowrap">
              First settlement {nextSettlementDateLabel}
            </span>
          </div>
        </div>

        {/* KPI 2: Cumulative Brier */}
        <div className="m3e-gala-card flex flex-col justify-between p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <span className="font-eyebrow text-[11px] font-semibold text-[#D4C8B8]">
                Swarm Brier vs. Markets
              </span>
              <InfoTooltip
                title="Swarm Brier Score"
                content={`Brier score measures probabilistic forecast error (0.0000 = perfect, lower is better). Before ${nextSettlementDateLabel} settlement, this displays Golden Globes pre-lock distance vs. Kalshi (MAE = Mean Absolute Error in percentage points).`}
                ariaLabel="Explain Swarm Brier vs. Markets"
              />
            </div>
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#10B981]" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="font-hero-numeral tabular-nums text-[28px] leading-none text-[#F5EFE6]">
              {cum.realizedBrier.swarm !== null
                ? cum.realizedBrier.swarm.toFixed(4)
                : preLockBrier.toFixed(4)}
            </span>
            <span className="font-mono-tabular tabular-nums text-[11px] font-semibold text-[#34D399]">
              {cum.realizedBrier.swarm !== null
                ? 'Realized Brier'
                : `Pre-Lock vs. Kalshi (${preLockMae.toFixed(2)}pp MAE)`}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[11px] text-[#9E8F7D]">
            <span className="whitespace-nowrap">
              Kalshi:{' '}
              <strong className="text-[#D4C8B8]">
                {cum.realizedBrier.kalshi !== null
                  ? cum.realizedBrier.kalshi.toFixed(4)
                  : `Awaiting ${nextSettlementDateLabel}`}
              </strong>
            </span>
            <span className="whitespace-nowrap">
              Poly:{' '}
              <strong className="text-[#D4C8B8]">
                {cum.realizedBrier.polymarket !== null
                  ? cum.realizedBrier.polymarket.toFixed(4)
                  : `Awaiting ${nextSettlementDateLabel}`}
              </strong>
            </span>
          </div>
        </div>

        {/* KPI 3: Contrarian Edge Win Rate */}
        <div className="m3e-gala-card flex flex-col justify-between p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <span className="font-eyebrow text-[11px] font-semibold text-[#D4C8B8]">
                Contrarian Edge Win Rate (≥5pp)
              </span>
              <InfoTooltip
                title="Contrarian Edge Win Rate (≥5pp)"
                content="Tracks locked categories where our Swarm differs from Kalshi by ≥5 percentage points (pp). A win means our pre-lock forecast achieves lower Brier error than Kalshi once official winners are announced."
                ariaLabel="Explain Contrarian Edge Win Rate"
              />
            </div>
            <TrendingUp className="h-4 w-4 shrink-0 text-[#E5B94E]" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-2">
            <span className="font-hero-numeral tabular-nums text-[28px] leading-none text-[#F5EFE6]">
              {cum.contrarianEdges.hitRatePct !== null
                ? `${cum.contrarianEdges.hitRatePct.toFixed(1)}%`
                : `${contrarianPendingCount} Pending`}
            </span>
            <span className="font-mono-tabular tabular-nums text-[11px] text-[#B8AA98]">
              {cum.contrarianEdges.total > 0
                ? `${cum.contrarianEdges.wins}/${cum.contrarianEdges.total} beat Kalshi`
                : 'locked ≥5pp edges queued'}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-[#9E8F7D]">
            Immutable SHA-256 pre-lock calls vs. Kalshi mid-price
          </div>
        </div>

        {/* KPI 4: Paper-Trade ROI */}
        <div className="m3e-gala-card flex flex-col justify-between p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <span className="font-eyebrow text-[11px] font-semibold text-[#D4C8B8]">
                Paper-Trade ROI (≥5pp Edges)
              </span>
              <InfoTooltip
                title="Hypothetical Paper-Trade Backtest"
                content="Educational hypothetical tracking only — not real-money trading or financial advice. Flat-Unit risks 1 equal unit per ≥5pp contrarian call; 1/4-Kelly scales hypothetical stake proportionally to edge size at 25% of full Kelly."
                ariaLabel="Explain Paper-Trade ROI"
                align="right"
              />
            </div>
            <span className="shrink-0 rounded-full border border-[rgba(218,179,98,0.24)] bg-[#211B16] px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#D4C8B8]">
              PAPER
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="font-hero-numeral tabular-nums text-[28px] leading-none text-[#F5EFE6]">
              {cum.paperTradeBacktest.flatUnitRoiPct !== null
                ? `${cum.paperTradeBacktest.flatUnitRoiPct >= 0 ? '+' : ''}${cum.paperTradeBacktest.flatUnitRoiPct.toFixed(1)}%`
                : '0.0%'}
            </span>
            <span className="font-mono-tabular tabular-nums text-[11px] text-[#B8AA98]">
              Flat-Unit · 1/4-Kelly:{' '}
              {cum.paperTradeBacktest.quarterKellyRoiPct !== null
                ? `${cum.paperTradeBacktest.quarterKellyRoiPct >= 0 ? '+' : ''}${cum.paperTradeBacktest.quarterKellyRoiPct.toFixed(1)}%`
                : 'Pending'}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-[#9E8F7D]">
            Educational hypothetical tracking only · updates after each ceremony
          </div>
        </div>
      </section>

      {/* EVENT TIMELINE CARDS (6 Q1 Awards Events) */}
      <section aria-label="2027 Q1 Awards Season Timeline" className="m3e-gala-card p-4 lg:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#E5B94E]" />
            <h2 className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
              2027 Q1 Awards Season Ledger · Zero-Leak Immutable Locks
            </h2>
          </div>
          <span className="font-mono-tabular text-[11px] text-[#9E8F7D]">
            Updated {formatPtShortDate(ledger.updatedAtUtc)} · All forecasts SHA-256 sealed pre-cutoff
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {TIMELINE_EVENTS.map((ev) => {
            const entry = ledger.events[ev.id];
            const status: EventLifecycleStatus = entry?.status ?? ev.status;
            const receipt = LOCK_RECEIPTS[ev.id];
            const plugin = CONFIGURED_EVENT_PLUGINS[ev.id];
            const isDossierVerified = Boolean(
              plugin &&
                plugin.categories.categories.length > 0 &&
                plugin.categories.categories.every(
                  (c) => c.nominees.length > 0 && c.nominees[0]?.status !== 'SCAFFOLD'
                )
            );
            const isNavigable =
              ev.id === 'golden-globes-2027' ||
              ev.id === 'oscar-noms-2027' ||
              ev.id === 'grammys-2027';
            const vsMeta = votingSystemMeta(ev.votingSystem);

            return (
              <div
                key={ev.id}
                className={`flex flex-col justify-between rounded-lg border p-3.5 transition lg:rounded-xl ${
                  status === 'LOCKED' || status === 'SETTLED'
                    ? 'border-[rgba(229,185,78,0.34)] bg-[#211B16]'
                    : 'border-[rgba(218,179,98,0.16)] bg-[#191511]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <InfoTooltip
                      title={`Status: ${status}`}
                      content={statusExplanation(status)}
                      ariaLabel={`Explain ${status} status`}
                      align="left"
                    >
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono-tabular text-[11px] font-bold tracking-wider uppercase ${statusPillClass(
                          status
                        )}`}
                      >
                        {status}
                      </span>
                    </InfoTooltip>
                    <span className="whitespace-nowrap font-mono-tabular text-[11px] text-[#9E8F7D]">
                      {formatPtShortDate(ev.settlementUtc)}
                    </span>
                  </div>

                  {isNavigable ? (
                    <button
                      type="button"
                      onClick={() => onSelectEventView(ev.id as SeasonViewId)}
                      className="group mt-2.5 flex min-h-[44px] w-full items-center justify-between gap-1 text-left text-[14px] font-bold leading-snug text-[#F5EFE6] transition hover:text-[#FFF2C2] cursor-pointer lg:min-h-[36px]"
                    >
                      <span>{ev.shortLabel}</span>
                      <span className="inline-flex shrink-0 items-center gap-0.5 font-mono-tabular text-[11px] font-semibold text-[#E5B94E] opacity-85 transition group-hover:translate-x-0.5 group-hover:opacity-100">
                        Open
                        <ArrowRight className="h-3 w-3" />
                      </span>
                    </button>
                  ) : (
                    <div className="mt-2.5 flex min-h-[44px] items-center justify-between gap-1 lg:min-h-[36px]">
                      <span className="text-[14px] font-bold leading-snug text-[#B8AA98]">
                        {ev.shortLabel}
                      </span>
                      <span className="shrink-0 font-mono-tabular text-[11px] text-[#9E8F7D]">
                        Coming soon
                      </span>
                    </div>
                  )}

                  <div className="mt-1.5 flex items-center justify-between gap-1 font-mono-tabular text-[11px] text-[#9E8F7D]">
                    <InfoTooltip
                      title={vsMeta.shortLabel}
                      content={vsMeta.explanation}
                      ariaLabel={`Explain ${vsMeta.shortLabel}`}
                      align="left"
                    >
                      <span className="border-b border-dotted border-[rgba(218,179,98,0.45)] text-[#B8AA98]">
                        {vsMeta.shortLabel}
                      </span>
                    </InfoTooltip>
                    <span className="tabular-nums">
                      {entry?.marketCount ?? ev.marketCount} mkts
                    </span>
                  </div>
                </div>

                <div className="mt-3 border-t border-[rgba(218,179,98,0.12)] pt-2.5">
                  {receipt ? (
                    <button
                      type="button"
                      id={`open-lock-receipt-${ev.id}`}
                      aria-label={`Inspect ${ev.shortLabel} SHA-256 lock receipt`}
                      onClick={() => setActiveReceipt(receipt)}
                      className="flex min-h-[44px] w-full items-center justify-between gap-1 rounded-lg border border-[#E5B94E]/40 bg-[#2C241D] px-2 py-1.5 font-mono-tabular text-[11px] font-semibold text-[#FFF2C2] transition hover:bg-[#3A2F25] cursor-pointer lg:min-h-[34px]"
                    >
                      <span className="flex shrink-0 items-center gap-1 whitespace-nowrap">
                        <FileKey2 className="h-3.5 w-3.5 shrink-0 text-[#E5B94E]" />
                        <span>SHA-256</span>
                      </span>
                      <span className="shrink-0 whitespace-nowrap text-[11px] text-[#E5B94E]">
                        {receipt.sha256.slice(0, 7)}
                      </span>
                    </button>
                  ) : (
                    <div className="flex items-center justify-between gap-1 font-mono-tabular text-[11px] text-[#9E8F7D]">
                      <span className="whitespace-nowrap">
                        Lock: {formatPtShortDate(ev.ballotLockUtc)}
                      </span>
                      <span
                        className={`whitespace-nowrap font-semibold ${
                          isDossierVerified ? 'text-emerald-300' : 'text-[#9E8F7D]'
                        }`}
                      >
                        {isDossierVerified
                          ? 'Dossier Ready'
                          : status === 'SCAFFOLD'
                          ? 'Dossier TBD'
                          : 'Queued'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* PER-CATEGORY CALIBRATION TABLE */}
      <section
        aria-label="Per-Category Calibration Table"
        className="m3e-gala-card flex min-h-[320px] flex-1 flex-col p-4 lg:p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
              Locked &amp; Settled Market Calibration Matrix
            </h2>
            <p className="mt-1 text-[12px] text-[#9E8F7D]">
              Side-by-side Swarm N=100 win probability vs. pre-lock Kalshi &amp; Polymarket mid-prices across all locked events.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-full border border-[rgba(218,179,98,0.18)] bg-[#120F0C] p-1">
            <button
              type="button"
              onClick={() => setSelectedEventFilter('ALL')}
              className={`min-h-[44px] rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer lg:min-h-[32px] ${
                selectedEventFilter === 'ALL'
                  ? 'border border-[rgba(229,185,78,0.34)] bg-[#2C241D] text-[#FFF2C2]'
                  : 'text-[#9E8F7D] hover:text-[#F5EFE6]'
              }`}
            >
              All Locked ({lockedReceiptsList.length})
            </button>
            {lockedReceiptsList.map((r) => (
              <button
                key={r.eventId}
                type="button"
                onClick={() => setSelectedEventFilter(r.eventId)}
                className={`min-h-[44px] rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer lg:min-h-[32px] ${
                  selectedEventFilter === r.eventId
                    ? 'border border-[rgba(229,185,78,0.34)] bg-[#2C241D] text-[#FFF2C2]'
                    : 'text-[#9E8F7D] hover:text-[#F5EFE6]'
                }`}
              >
                {r.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[rgba(218,179,98,0.16)] font-eyebrow text-[11px] text-[#9E8F7D]">
                <th className="py-2.5 pr-3 whitespace-nowrap">Event</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Category</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Swarm #1 Leader</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
                    Swarm %
                    <InfoTooltip
                      title="Swarm Win Probability"
                      content="Percentage of N=100 simulated 200-voter elections won by the #1 leader under zero market-odds leakage."
                      ariaLabel="Explain Swarm %"
                    />
                  </span>
                </th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
                    Kalshi %
                    <InfoTooltip
                      title="Pre-Lock Kalshi %"
                      content="Pre-cutoff implied win probability on Kalshi (CFTC-regulated prediction market). '—' indicates no active contract before lock."
                      ariaLabel="Explain Kalshi %"
                    />
                  </span>
                </th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
                    Polymarket %
                    <InfoTooltip
                      title="Pre-Lock Polymarket %"
                      content="Pre-cutoff implied win probability on Polymarket. '—' indicates no active contract before lock."
                      ariaLabel="Explain Polymarket %"
                    />
                  </span>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    Largest Edge (vs. Kalshi)
                    <InfoTooltip
                      title="Largest Category Edge (vs. Kalshi)"
                      content="Highlights whichever nominee in the category has the biggest percentage-point (pp) gap between Swarm % and pre-lock Kalshi % — not always the #1 leader. Green pills flag ≥5.0pp contrarian calls."
                      ariaLabel="Explain Largest Edge vs. Kalshi"
                      align="right"
                    />
                  </span>
                </th>
                <th className="py-2.5 pl-3 text-right whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(218,179,98,0.10)] text-[13px]">
              {calibrationRows.map((row) => (
                <tr
                  key={`${row.eventId}-${row.categoryId}`}
                  className="transition hover:bg-[#211B16]/70"
                >
                  <td className="py-3 pr-3 font-medium whitespace-nowrap text-[#D4C8B8]">
                    {row.eventLabel}
                  </td>
                  <td className="py-3 px-3 font-semibold whitespace-nowrap text-[#F5EFE6]">
                    {row.categoryName}
                  </td>
                  <td className="py-3 px-3">
                    <span className="font-semibold text-[#FFF2C2]">{row.leaderName}</span>
                    {row.leaderFilm !== row.leaderName && (
                      <span className="ml-1.5 text-[12px] text-[#9E8F7D]">
                        ({row.leaderFilm})
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-tabular tabular-nums font-bold text-[#F5DF9F]">
                    {row.swarmPct.toFixed(1)}%
                  </td>
                  <td className="py-3 px-3 text-right font-mono-tabular tabular-nums text-[#D4C8B8]">
                    {row.kalshiPct !== null ? `${row.kalshiPct.toFixed(1)}%` : '—'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-tabular tabular-nums text-[#B8AA98]">
                    {row.polymarketPct !== null ? `${row.polymarketPct.toFixed(1)}%` : '—'}
                  </td>
                  <td className="py-3 px-3 font-mono-tabular tabular-nums text-[12px]">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 ${
                        !row.hasMarketQuote
                          ? 'border border-[rgba(218,179,98,0.14)] bg-[#191511] text-[#9E8F7D]'
                          : row.isContrarian
                          ? 'border border-emerald-400/35 bg-emerald-500/14 text-emerald-300'
                          : 'bg-[#211B16] text-[#B8AA98]'
                      }`}
                    >
                      {row.topEdgeLabel}
                    </span>
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold uppercase ${statusPillClass(
                        row.status
                      )}`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-[11px] text-[#9E8F7D]">
          — indicates no active pre-lock Kalshi or Polymarket contract for that category.
        </p>
      </section>

      {/* SHA-256 LOCK RECEIPT MODAL POPOVER */}
      {activeReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${activeReceipt.title} SHA-256 Lock Receipt`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4 backdrop-blur-sm"
          onClick={() => setActiveReceipt(null)}
        >
          <div
            className="m3e-shock-pulse flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E5B94E]/45 bg-[#191511] shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[rgba(218,179,98,0.18)] bg-[#241E18] px-5 py-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileKey2 className="h-4 w-4 shrink-0 text-[#E5B94E]" />
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold text-[#FFF2C2]">
                    {activeReceipt.title} — Immutable SHA-256 Lock Receipt
                  </h3>
                  <p className="mt-0.5 font-mono-tabular text-[11px] text-[#B8AA98]">
                    v{formatSimVersion(activeReceipt.simVersion)} · {activeReceipt.model} · N=
                    {activeReceipt.runs} Monte Carlo seeds
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close lock receipt"
                onClick={() => setActiveReceipt(null)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#B8AA98] hover:bg-[#2C241D] hover:text-[#F5EFE6] cursor-pointer lg:h-9 lg:w-9"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto p-5">
              {/* Plain-English Anti-Hindsight Explainer */}
              <p className="rounded-xl border border-[rgba(218,179,98,0.18)] bg-[#211B16] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#D4C8B8]">
                <strong className="text-[#FFF2C2]">How this proves zero hindsight:</strong> This
                SHA-256 fingerprint cryptographically seals our exact pre-cutoff probability file
                and Git commit before voting closes — any retroactive edit changes the hash.
              </p>

              {/* Cryptographic Verification Block */}
              <div className="space-y-2.5 rounded-xl border border-[rgba(218,179,98,0.22)] bg-[#120F0C] p-4 font-mono-tabular text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#9E8F7D]">SHA-256 Digest</span>
                  <button
                    type="button"
                    onClick={() => handleCopySha(activeReceipt.sha256)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[rgba(218,179,98,0.26)] bg-[#211B16] px-3 py-1 text-[11px] font-semibold text-[#F5DF9F] hover:bg-[#2C241D] cursor-pointer lg:min-h-[32px]"
                  >
                    {copiedSha ? (
                      <>
                        <Check className="h-3 w-3 text-[#34D399]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy SHA-256
                      </>
                    )}
                  </button>
                </div>
                <div className="break-all rounded-lg bg-[#191511] px-3 py-2 text-[12px] font-semibold text-[#FFF2C2]">
                  {activeReceipt.sha256}
                </div>
                <div className="grid grid-cols-1 gap-2 pt-1 text-[11px] sm:grid-cols-2">
                  <div className="flex items-center gap-1.5 text-[#D4C8B8]">
                    <GitCommit className="h-3.5 w-3.5 text-[#E5B94E]" />
                    <span>Commit:</span>
                    <span className="text-[#F5EFE6]">
                      {activeReceipt.gitCommitSha.slice(0, 12)}
                    </span>
                  </div>
                  <div className="text-[#D4C8B8]">
                    Locked:{' '}
                    <span className="text-[#F5EFE6]">
                      {formatPtShortDate(activeReceipt.lockedAtUtc)} ({activeReceipt.lockedAtUtc})
                    </span>
                  </div>
                </div>
              </div>

              {/* Locked Odds Table */}
              <div>
                <div className="mb-2 font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
                  Locked Probability Matrix ({Object.keys(activeReceipt.lockedProbabilities).length}{' '}
                  Categories)
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {Object.entries(activeReceipt.lockedProbabilities).map(([catId, probs]) => {
                    const meta = activeReceipt.categoryMeta[catId];
                    const topThree = [...(meta?.nominees || [])]
                      .sort((a, b) => (probs[b.id] ?? 0) - (probs[a.id] ?? 0))
                      .slice(0, 3);
                    return (
                      <div
                        key={catId}
                        className="rounded-xl border border-[rgba(218,179,98,0.16)] bg-[#211B16] p-3"
                      >
                        <div className="text-[12px] font-bold text-[#F5DF9F]">
                          {meta?.shortName || catId}
                        </div>
                        <div className="mt-1.5 space-y-1">
                          {topThree.map((n) => (
                            <div
                              key={n.id}
                              className="flex items-center justify-between text-[12px]"
                            >
                              <span className="truncate pr-2 text-[#E8DCC8]">{n.name}</span>
                              <span className="font-mono-tabular tabular-nums font-semibold text-[#FFF2C2]">
                                {(probs[n.id] ?? 0).toFixed(1)}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
