import React, { useMemo, useState } from 'react';
import {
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
  LOCK_RECEIPTS,
  SEASON_LEDGER,
  TIMELINE_EVENTS,
  type EventLifecycleStatus,
  type LockReceipt,
  type SeasonViewId,
} from '../data/seasonLedger';

interface SeasonScoreboardProps {
  onSelectEventView: (view: SeasonViewId) => void;
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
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
      return 'border-[rgba(212,175,55,0.18)] bg-[#211B16] text-[#9B8E7E]';
  }
}

function votingSystemShort(vs: string): string {
  if (vs === 'nomination_slate') return 'Branch Slate';
  if (vs === 'preferential_irv') return 'Preferential IRV';
  return 'Plurality';
}

export const SeasonScoreboard: React.FC<SeasonScoreboardProps> = ({
  onSelectEventView,
}) => {
  const [selectedEventFilter, setSelectedEventFilter] = useState<string>('ALL');
  const [activeReceipt, setActiveReceipt] = useState<LockReceipt | null>(null);
  const [copiedSha, setCopiedSha] = useState<boolean>(false);

  const ledger = SEASON_LEDGER;
  const cum = ledger.cumulative;

  const lockedReceiptsList = useMemo(() => Object.values(LOCK_RECEIPTS), []);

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

        // Also check largest absolute edge in category
        let maxAbsEdge = edgePp ?? 0;
        let maxEdgeNom = leader.name;
        for (const nom of sortedNoms) {
          const k = quotes[nom.id]?.kalshiPct;
          if (typeof k === 'number') {
            const diff = Number(((probs[nom.id] ?? 0) - k).toFixed(1));
            if (Math.abs(diff) > Math.abs(maxAbsEdge)) {
              maxAbsEdge = diff;
              maxEdgeNom = nom.name;
            }
          }
        }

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
          topEdgeLabel:
            maxAbsEdge !== 0
              ? `${maxEdgeNom} (${maxAbsEdge > 0 ? '+' : ''}${maxAbsEdge.toFixed(1)}pp)`
              : 'Aligned',
          isContrarian: Math.abs(maxAbsEdge) >= 5.0,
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
    <main className="mx-auto flex w-full max-w-[1860px] flex-1 flex-col gap-3.5 px-5 pt-3.5 pb-6">
      {/* TOP KPI STRIP (4 Compact Gala Cards) */}
      <section
        aria-label="2027 Season Calibration KPIs"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {/* KPI 1: Settled Markets */}
        <div className="m3e-gala-hero-card flex flex-col justify-between px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-[10px] font-semibold text-[#C8B9A3]">
              Settled Markets
            </span>
            <Award className="h-3.5 w-3.5 text-[#E5B94E]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-hero-numeral text-[28px] leading-none text-[#FFF2C2]">
              {cum.settledMarketsCount}
            </span>
            <span className="font-mono-tabular text-[12px] text-[#B8AA98]">
              / {ledger.targetSettledMarkets}+ Target
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#B8AA98]">
            <span className="rounded-full border border-[#E5B94E]/35 bg-[#2C241D] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#F5DF9F]">
              {cum.lockedMarketsCount} Locked Pre-Ceremony
            </span>
            <span>First settlement Jan 10</span>
          </div>
        </div>

        {/* KPI 2: Cumulative Brier */}
        <div className="m3e-gala-card flex flex-col justify-between px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-[10px] font-semibold text-[#C8B9A3]">
              Swarm Brier vs. Markets
            </span>
            <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-hero-numeral text-[28px] leading-none text-[#F5EFE6]">
              {cum.realizedBrier.swarm !== null
                ? cum.realizedBrier.swarm.toFixed(4)
                : preLockBrier.toFixed(4)}
            </span>
            <span className="font-mono-tabular text-[11px] text-[#10B981]">
              {cum.realizedBrier.swarm !== null
                ? 'Realized Brier'
                : `Pre-Lock vs. Kalshi (${preLockMae}pp MAE)`}
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-3 font-mono-tabular text-[10.5px] text-[#9B8E7E]">
            <span>
              Kalshi:{' '}
              <strong className="text-[#D6C5AE]">
                {cum.realizedBrier.kalshi !== null
                  ? cum.realizedBrier.kalshi.toFixed(4)
                  : 'Awaiting Jan 10'}
              </strong>
            </span>
            <span>·</span>
            <span>
              Poly:{' '}
              <strong className="text-[#D6C5AE]">
                {cum.realizedBrier.polymarket !== null
                  ? cum.realizedBrier.polymarket.toFixed(4)
                  : 'Awaiting Jan 10'}
              </strong>
            </span>
          </div>
        </div>

        {/* KPI 3: Contrarian Edge Win Rate */}
        <div className="m3e-gala-card flex flex-col justify-between px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-[10px] font-semibold text-[#C8B9A3]">
              Contrarian Edge Win Rate (≥5pp)
            </span>
            <TrendingUp className="h-3.5 w-3.5 text-[#E5B94E]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-hero-numeral text-[28px] leading-none text-[#F5EFE6]">
              {cum.contrarianEdges.hitRatePct !== null
                ? `${cum.contrarianEdges.hitRatePct.toFixed(1)}%`
                : `${contrarianPendingCount} Live`}
            </span>
            <span className="font-mono-tabular text-[11px] text-[#B8AA98]">
              {cum.contrarianEdges.total > 0
                ? `${cum.contrarianEdges.wins}/${cum.contrarianEdges.total} beat Kalshi`
                : 'locked ≥5pp edges queued'}
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-[#9B8E7E]">
            Immutable SHA-256 pre-lock calls vs. Kalshi mid-price
          </div>
        </div>

        {/* KPI 4: Paper-Trade ROI */}
        <div className="m3e-gala-card flex flex-col justify-between px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-[10px] font-semibold text-[#C8B9A3]">
              Paper-Trade ROI (≥5pp Edges)
            </span>
            <span className="rounded-full border border-[rgba(212,175,55,0.22)] bg-[#211B16] px-2 py-0.5 font-mono-tabular text-[9.5px] text-[#C8B9A3]">
              PAPER BACKTEST
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-hero-numeral text-[28px] leading-none text-[#F5EFE6]">
              {cum.paperTradeBacktest.flatUnitRoiPct !== null
                ? `${cum.paperTradeBacktest.flatUnitRoiPct >= 0 ? '+' : ''}${cum.paperTradeBacktest.flatUnitRoiPct}%`
                : '0.0%'}
            </span>
            <span className="font-mono-tabular text-[11px] text-[#B8AA98]">
              Flat-Unit · 1/4-Kelly:{' '}
              {cum.paperTradeBacktest.quarterKellyRoiPct !== null
                ? `${cum.paperTradeBacktest.quarterKellyRoiPct >= 0 ? '+' : ''}${cum.paperTradeBacktest.quarterKellyRoiPct}%`
                : 'Pending'}
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-[#9B8E7E]">
            Theoretical simulation only · auto-updates via <code className="font-mono-tabular text-[#D6C5AE]">settle:event</code>
          </div>
        </div>
      </section>

      {/* EVENT TIMELINE CARDS (6 Q1 Awards Events) */}
      <section aria-label="2027 Q1 Awards Season Timeline" className="m3e-gala-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-[#E5B94E]" />
            <h2 className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
              2027 Q1 Awards Season Ledger · Zero-Leak Immutable Locks
            </h2>
          </div>
          <span className="font-mono-tabular text-[10.5px] text-[#9B8E7E]">
            Ledger Updated: {formatShortDate(ledger.updatedAtUtc)} · All forecasts SHA-256 hashed pre-cutoff
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {TIMELINE_EVENTS.map((ev) => {
            const entry = ledger.events[ev.id];
            const status: EventLifecycleStatus = entry?.status ?? ev.status;
            const receipt = LOCK_RECEIPTS[ev.id];
            const isNavigable =
              ev.id === 'golden-globes-2027' ||
              ev.id === 'oscar-noms-2027' ||
              ev.id === 'grammys-2027';

            return (
              <div
                key={ev.id}
                className={`flex flex-col justify-between rounded-2xl border p-3 transition ${
                  status === 'LOCKED' || status === 'SETTLED'
                    ? 'border-[rgba(229,185,78,0.34)] bg-[#211B16]'
                    : 'border-[rgba(212,175,55,0.14)] bg-[#191511]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono-tabular text-[9.5px] font-bold tracking-wider uppercase ${statusPillClass(
                        status
                      )}`}
                    >
                      {status}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-[#9B8E7E]">
                      {formatShortDate(ev.settlementUtc)}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!isNavigable}
                    onClick={() => {
                      if (isNavigable) onSelectEventView(ev.id as SeasonViewId);
                    }}
                    className={`mt-2 block text-left text-[13.5px] font-bold leading-snug ${
                      isNavigable
                        ? 'text-[#F5EFE6] hover:text-[#FFF2C2] cursor-pointer'
                        : 'text-[#B8AA98] cursor-default'
                    }`}
                  >
                    {ev.shortLabel}
                  </button>

                  <div className="mt-1 flex items-center justify-between font-mono-tabular text-[10px] text-[#9B8E7E]">
                    <span>{votingSystemShort(ev.votingSystem)}</span>
                    <span>{entry?.marketCount ?? ev.marketCount} mkts</span>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-[rgba(212,175,55,0.12)]">
                  {receipt ? (
                    <button
                      type="button"
                      id={`open-lock-receipt-${ev.id}`}
                      onClick={() => setActiveReceipt(receipt)}
                      className="flex w-full items-center justify-between gap-1.5 rounded-xl border border-[#E5B94E]/40 bg-[#2C241D] px-2.5 py-1.5 font-mono-tabular text-[10.5px] font-semibold text-[#FFF2C2] hover:bg-[#3A2F25] transition cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <FileKey2 className="h-3 w-3 shrink-0 text-[#E5B94E]" />
                        <span>SHA-256 Receipt</span>
                      </span>
                      <span className="text-[9.5px] text-[#E5B94E]">
                        {receipt.sha256.slice(0, 7)}
                      </span>
                    </button>
                  ) : (
                    <div className="flex items-center justify-between font-mono-tabular text-[10px] text-[#847768]">
                      <span>Lock: {formatShortDate(ev.ballotLockUtc)}</span>
                      <span>{status === 'SCAFFOLD' ? 'Dossier TBD' : 'Queued'}</span>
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
        className="m3e-gala-card flex min-h-[320px] flex-1 flex-col p-4"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
              Locked & Settled Market Calibration Matrix
            </h2>
            <p className="mt-0.5 text-[11.5px] text-[#9B8E7E]">
              Side-by-side Swarm N=100 probability vs. pre-lock Kalshi & Polymarket mid-prices across all locked events.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-full border border-[rgba(212,175,55,0.18)] bg-[#120F0C] p-0.5">
            <button
              type="button"
              onClick={() => setSelectedEventFilter('ALL')}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                selectedEventFilter === 'ALL'
                  ? 'bg-[#2C241D] text-[#FFF2C2] border border-[rgba(229,185,78,0.34)]'
                  : 'text-[#9B8E7E] hover:text-[#F5EFE6]'
              }`}
            >
              All Locked ({lockedReceiptsList.length})
            </button>
            {lockedReceiptsList.map((r) => (
              <button
                key={r.eventId}
                type="button"
                onClick={() => setSelectedEventFilter(r.eventId)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  selectedEventFilter === r.eventId
                    ? 'bg-[#2C241D] text-[#FFF2C2] border border-[rgba(229,185,78,0.34)]'
                    : 'text-[#9B8E7E] hover:text-[#F5EFE6]'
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
              <tr className="border-b border-[rgba(212,175,55,0.16)] font-eyebrow text-[9.5px] text-[#9B8E7E]">
                <th className="py-2 pr-3">Event</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3">Swarm #1 Leader</th>
                <th className="py-2 px-3 text-right">Swarm %</th>
                <th className="py-2 px-3 text-right">Kalshi %</th>
                <th className="py-2 px-3 text-right">Polymarket %</th>
                <th className="py-2 px-3">Largest Edge (vs. Kalshi)</th>
                <th className="py-2 pl-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(212,175,55,0.09)] text-[12.5px]">
              {calibrationRows.map((row) => (
                <tr
                  key={`${row.eventId}-${row.categoryId}`}
                  className="hover:bg-[#211B16]/70 transition"
                >
                  <td className="py-2.5 pr-3 font-medium text-[#C8B9A3] whitespace-nowrap">
                    {row.eventLabel}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#F5EFE6] whitespace-nowrap">
                    {row.categoryName}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="font-semibold text-[#FFF2C2]">{row.leaderName}</span>
                    {row.leaderFilm !== row.leaderName && (
                      <span className="ml-1.5 text-[11px] text-[#9B8E7E]">
                        ({row.leaderFilm})
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular font-bold text-[#F5DF9F]">
                    {row.swarmPct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular text-[#D6C5AE]">
                    {row.kalshiPct !== null ? `${row.kalshiPct}%` : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular text-[#B8AA98]">
                    {row.polymarketPct !== null ? `${row.polymarketPct}%` : '—'}
                  </td>
                  <td className="py-2.5 px-3 font-mono-tabular text-[11.5px]">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 ${
                        row.isContrarian
                          ? 'bg-emerald-500/14 text-emerald-300 border border-emerald-400/30'
                          : 'bg-[#211B16] text-[#B8AA98]'
                      }`}
                    >
                      {row.topEdgeLabel}
                    </span>
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 font-mono-tabular text-[9.5px] font-bold uppercase ${statusPillClass(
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
            <div className="flex items-center justify-between border-b border-[rgba(212,175,55,0.18)] bg-[#211B16] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <FileKey2 className="h-4 w-4 text-[#E5B94E]" />
                <div>
                  <h3 className="text-[14px] font-bold text-[#FFF2C2]">
                    {activeReceipt.title} — Immutable SHA-256 Lock Receipt
                  </h3>
                  <p className="font-mono-tabular text-[10.5px] text-[#B8AA98]">
                    v{activeReceipt.simVersion} · {activeReceipt.model} · N={activeReceipt.runs} Monte Carlo seeds
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close lock receipt"
                onClick={() => setActiveReceipt(null)}
                className="rounded-full p-1.5 text-[#9B8E7E] hover:bg-[#2C241D] hover:text-[#F5EFE6] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 space-y-4">
              {/* Cryptographic Verification Block */}
              <div className="rounded-2xl border border-[rgba(212,175,55,0.22)] bg-[#120F0C] p-3.5 font-mono-tabular text-[11px] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#9B8E7E]">SHA-256 Digest</span>
                  <button
                    type="button"
                    onClick={() => handleCopySha(activeReceipt.sha256)}
                    className="inline-flex items-center gap-1 rounded-full border border-[rgba(212,175,55,0.26)] bg-[#211B16] px-2.5 py-0.5 text-[10px] text-[#F5DF9F] hover:bg-[#2C241D] cursor-pointer"
                  >
                    {copiedSha ? (
                      <>
                        <Check className="h-3 w-3 text-[#10B981]" />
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
                <div className="break-all rounded-xl bg-[#191511] px-3 py-2 text-[11.5px] font-semibold text-[#FFF2C2]">
                  {activeReceipt.sha256}
                </div>
                <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2 text-[10.5px]">
                  <div className="flex items-center gap-1.5 text-[#C8B9A3]">
                    <GitCommit className="h-3.5 w-3.5 text-[#E5B94E]" />
                    <span>Commit:</span>
                    <span className="text-[#F5EFE6]">{activeReceipt.gitCommitSha.slice(0, 12)}</span>
                  </div>
                  <div className="text-[#C8B9A3]">
                    Locked UTC: <span className="text-[#F5EFE6]">{activeReceipt.lockedAtUtc}</span>
                  </div>
                </div>
              </div>

              {/* Locked Odds Table */}
              <div>
                <div className="mb-2 font-eyebrow text-[10px] font-semibold text-[#E5B94E]">
                  Locked Probability Matrix ({Object.keys(activeReceipt.lockedProbabilities).length} Categories)
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {Object.entries(activeReceipt.lockedProbabilities).map(([catId, probs]) => {
                    const meta = activeReceipt.categoryMeta[catId];
                    const topThree = [...(meta?.nominees || [])]
                      .sort((a, b) => (probs[b.id] ?? 0) - (probs[a.id] ?? 0))
                      .slice(0, 3);
                    return (
                      <div
                        key={catId}
                        className="rounded-xl border border-[rgba(212,175,55,0.14)] bg-[#211B16] p-3"
                      >
                        <div className="text-[11.5px] font-bold text-[#F5DF9F]">
                          {meta?.shortName || catId}
                        </div>
                        <div className="mt-1.5 space-y-1">
                          {topThree.map((n) => (
                            <div
                              key={n.id}
                              className="flex items-center justify-between text-[11px]"
                            >
                              <span className="truncate pr-2 text-[#E8DCC8]">{n.name}</span>
                              <span className="font-mono-tabular font-semibold text-[#FFF2C2]">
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
