import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  Copy,
  FileKey2,
  Layers,
  Lock,
  ShieldCheck,
  Users,
  Vote,
} from 'lucide-react';
import {
  CONFIGURED_EVENT_PLUGINS,
  LOCK_RECEIPTS,
  SEASON_LEDGER,
} from '../data/seasonLedger';
import { InfoTooltip } from './InfoTooltip';

interface ScaffoldEventViewProps {
  eventId: 'oscar-noms-2027' | 'grammys-2027';
  onOpenScoreboard: () => void;
  onReturnToGlobes: () => void;
}

function formatPtDate(iso: string): string {
  try {
    const d = new Date(iso);
    return `${d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'America/Los_Angeles',
    })} PT`;
  } catch {
    return iso;
  }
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

function computeCountdownLabel(targetIso: string, isLocked: boolean): string {
  if (isLocked) return 'Ballot Forecast Locked';
  const diffMs = new Date(targetIso).getTime() - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 'Ballot Window Closed';
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  return `${days}d ${hours}h to Ballot Lock`;
}

function getVotingSystemMeta(votingSystem: string): {
  label: string;
  shortLabel: string;
  explanation: string;
} {
  if (votingSystem === 'nomination_slate') {
    return {
      label: 'Multi-Slot Branch Nomination Slate',
      shortLabel: 'Branch Slate',
      explanation:
        'Each Academy branch nominates 5 contenders in its craft; all branches nominate up to 10 films for Best Picture.',
    };
  }
  if (votingSystem === 'preferential_irv') {
    return {
      label: 'Preferential IRV Ranked-Choice',
      shortLabel: 'Preferential IRV',
      explanation:
        'Instant-Runoff Voting: voters rank films 1–10; lowest-ranked contenders are eliminated and ballots redistribute until one passes 50%.',
    };
  }
  return {
    label: 'Single-Choice Plurality',
    shortLabel: 'Plurality',
    explanation:
      'Each voter casts a single ballot for one contender per category; the nominee with the highest vote total wins.',
  };
}

export const ScaffoldEventView: React.FC<ScaffoldEventViewProps> = ({
  eventId,
  onOpenScoreboard,
  onReturnToGlobes,
}) => {
  const [copiedSha, setCopiedSha] = useState<boolean>(false);

  const plugin = CONFIGURED_EVENT_PLUGINS[eventId];
  const receipt = LOCK_RECEIPTS[eventId] ?? null;
  const ledgerEntry = SEASON_LEDGER.events[eventId];

  const lockedRows = useMemo(() => {
    if (!receipt) return [];
    return Object.entries(receipt.lockedProbabilities).map(([catId, probs]) => {
      const meta = receipt.categoryMeta[catId];
      const quotes = receipt.preLockMarketQuotes?.[catId]?.nominees || {};
      const ranked = [...(meta?.nominees || [])].sort(
        (a, b) => (probs[b.id] ?? 0) - (probs[a.id] ?? 0)
      );
      const leader = ranked[0];
      const runnerUp = ranked[1];
      const leaderPct = leader ? probs[leader.id] ?? 0 : 0;
      const runnerUpPct = runnerUp ? probs[runnerUp.id] ?? 0 : 0;
      const kalshiPct = leader ? quotes[leader.id]?.kalshiPct ?? null : null;
      const votingMeta = getVotingSystemMeta(
        meta?.votingSystem || receipt.votingSystem
      );

      return {
        categoryId: catId,
        categoryName: meta?.name || meta?.shortName || catId,
        categoryShort: meta?.shortName || catId,
        leaderName: leader?.name || '—',
        leaderWork: leader?.film || '',
        swarmPct: leaderPct,
        runnerUpName: runnerUp?.name || null,
        runnerUpPct,
        kalshiPct,
        votingShort: votingMeta.shortLabel,
        votingExplanation: votingMeta.explanation,
      };
    });
  }, [receipt]);

  if (!plugin) return null;

  const { manifest, electorate, categories } = plugin;
  const effectiveStatus = ledgerEntry?.status ?? manifest.status;
  const isLocked =
    effectiveStatus === 'LOCKED' ||
    effectiveStatus === 'SETTLED' ||
    Boolean(receipt);

  const votingMeta = getVotingSystemMeta(manifest.votingSystem);
  const isVerifiedDossier = categories.categories.every(
    (c) => c.nominees.length > 0 && c.nominees[0]?.status !== 'SCAFFOLD'
  );
  const lockedRuns = receipt?.runs ?? ledgerEntry?.runs ?? 100;

  const handleCopySha = (sha: string) => {
    void navigator.clipboard?.writeText(sha);
    setCopiedSha(true);
    window.setTimeout(() => setCopiedSha(false), 1800);
  };

  return (
    <main className="mx-auto flex w-full max-w-[1800px] flex-1 flex-col gap-4 px-4 py-4 lg:px-6 lg:py-6">
      {/* Top Hero Banner */}
      <section className="m3e-gala-hero-card flex flex-wrap items-start justify-between gap-4 px-4 py-4 lg:px-6 lg:py-5">
        <div className="min-w-0 max-w-3xl flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono-tabular text-[11px] font-bold tracking-wider uppercase ${
                isLocked
                  ? 'border-emerald-400/45 bg-emerald-500/14 text-emerald-200'
                  : 'border-[#E5B94E]/45 bg-[#382B14] text-[#FFF2C2]'
              }`}
            >
              {isLocked ? (
                <Lock className="h-3 w-3 text-[#34D399]" />
              ) : (
                <CalendarClock className="h-3 w-3 text-[#E5B94E]" />
              )}
              {computeCountdownLabel(manifest.ballotLockUtc, isLocked)}
            </span>

            <InfoTooltip
              title={votingMeta.label}
              content={votingMeta.explanation}
              ariaLabel={`Explain ${votingMeta.label}`}
            >
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(218,179,98,0.24)] bg-[#211B16] px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[#D4C8B8]">
                <Vote className="h-3 w-3 text-[#E5B94E]" />
                {votingMeta.label}
              </span>
            </InfoTooltip>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono-tabular text-[11px] font-semibold ${
                isLocked
                  ? 'border-[#E5B94E]/45 bg-[#382B14] text-[#FFF2C2]'
                  : isVerifiedDossier
                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                  : 'border-amber-400/30 bg-amber-500/12 text-amber-200'
              }`}
            >
              {isLocked
                ? `FORECAST LOCKED · SHA-256 SEALED (N=${lockedRuns})`
                : isVerifiedDossier
                ? `PRE-SWEEP DOSSIER VERIFIED · LOCKING BEFORE ${formatPtShortDate(
                    manifest.ballotLockUtc
                  ).toUpperCase()}`
                : 'PRE-SWEEP RESEARCH IN PROGRESS'}
            </span>
          </div>

          <h1 className="mt-3 font-editorial text-[26px] leading-tight font-semibold text-[#F5EFE6] lg:text-[28px]">
            {manifest.title}
          </h1>

          <p className="mt-2 text-[13px] leading-relaxed text-[#D4C8B8]">
            {isLocked ? (
              <>
                Pre-cutoff contenders, electorate blocs, and{' '}
                <span className="font-mono-tabular font-semibold text-[#FFF2C2]">
                  N={lockedRuns}
                </span>{' '}
                Monte Carlo win probabilities are cryptographically sealed ahead of the{' '}
                <span className="font-semibold text-[#F5EFE6]">
                  {formatPtDate(manifest.ballotLockUtc)}
                </span>{' '}
                ballot cutoff. Zero market odds entered voter prompts; official winners settle on{' '}
                <span className="font-semibold text-[#F5EFE6]">
                  {formatPtDate(manifest.settlementUtc)}
                </span>
                .
              </>
            ) : isVerifiedDossier ? (
              <>
                Verified pre-cutoff contenders, electorate blocs, and branch voting rules are
                loaded under our zero-leak causal firewall (ballot cutoff{' '}
                <span className="font-semibold text-[#F5EFE6]">
                  {formatPtDate(manifest.ballotLockUtc)}
                </span>
                ). The full{' '}
                <span className="font-mono-tabular font-semibold text-[#FFF2C2]">N=100</span>{' '}
                Monte Carlo forecast will be cryptographically sealed before voting closes.
              </>
            ) : (
              <>
                Electorate architecture, voting mechanics, and our zero-leak causal cutoff (
                <span className="font-semibold text-[#F5EFE6]">
                  {formatPtDate(manifest.ballotLockUtc)}
                </span>
                ) are configured. Contender dossiers are being verified ahead of the pre-cutoff
                sweep and cryptographic lock.
              </>
            )}
          </p>

          {isLocked && receipt && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-[rgba(218,179,98,0.22)] bg-[#191511] px-3 py-2 lg:rounded-xl">
              <FileKey2 className="h-3.5 w-3.5 shrink-0 text-[#E5B94E]" />
              <span className="font-mono-tabular text-[11px] font-semibold text-[#B8AA98]">
                SHA-256 Seal:
              </span>
              <code className="font-mono-tabular text-[12px] font-semibold text-[#FFF2C2]">
                {receipt.sha256.slice(0, 16)}…
              </code>
              <button
                type="button"
                onClick={() => handleCopySha(receipt.sha256)}
                className="ml-auto inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[rgba(218,179,98,0.28)] bg-[#241E18] px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[#F5DF9F] hover:bg-[#2C241D] cursor-pointer lg:min-h-[32px]"
              >
                {copiedSha ? (
                  <>
                    <Check className="h-3 w-3 text-[#34D399]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy Hash
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenScoreboard}
            className="m3e-morph-pill inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[rgba(229,185,78,0.40)] bg-[#2C241D] px-4 py-2 text-[12px] font-semibold text-[#FFF2C2] hover:bg-[#3A2F25] cursor-pointer lg:min-h-[36px]"
          >
            {isLocked
              ? 'Inspect SHA-256 Receipt & Scoreboard'
              : 'View 2027 Scoreboard'}
          </button>
          <button
            type="button"
            onClick={onReturnToGlobes}
            className="m3e-morph-pill inline-flex min-h-[44px] items-center rounded-full bg-gradient-to-b from-[#F0CA6C] to-[#D4A236] px-4 py-2 text-[12px] font-bold text-[#1A140B] shadow-[0_2px_10px_rgba(229,185,78,0.28)] cursor-pointer lg:min-h-[36px]"
          >
            Return to Golden Globes Desk
          </button>
        </div>
      </section>

      {/* LOCKED FORECAST TABLE (shown for cryptographically sealed events like Grammys 2027) */}
      {isLocked && lockedRows.length > 0 && (
        <section
          aria-label={`${manifest.shortLabel} Locked Forecast Matrix`}
          className="m3e-gala-card flex flex-col gap-3 p-4 lg:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#E5B94E]" />
                <h2 className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
                  Locked Forecast Matrix ({lockedRows.length} Categories · N={lockedRuns} Monte
                  Carlo Runs)
                </h2>
              </div>
              <p className="mt-1 text-[12px] text-[#B8AA98]">
                Pre-cutoff Swarm win probabilities sealed in SHA-256 receipt{' '}
                <span className="font-mono-tabular text-[#F5DF9F]">
                  {receipt?.sha256.slice(0, 10)}
                </span>{' '}
                ahead of {formatPtDate(manifest.settlementUtc)} settlement.
              </p>
            </div>
            <InfoTooltip
              title="Zero-Leak Firewall Verified"
              content="Only verified pre-cutoff nominations and discography facts entered voter prompts. Zero Kalshi or Polymarket prices are ever exposed to AI voters."
              ariaLabel="Explain Zero-Leak Firewall"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[#34D399]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Zero-Leak Firewall Verified
              </span>
            </InfoTooltip>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[rgba(218,179,98,0.16)] font-eyebrow text-[11px] text-[#9E8F7D]">
                  <th className="py-2.5 pr-3">Category</th>
                  <th className="py-2.5 px-3">Swarm #1 Leader</th>
                  <th className="py-2.5 px-3 text-right">
                    <span className="inline-flex items-center justify-end gap-1">
                      Swarm %
                      <InfoTooltip
                        title="Swarm Win Probability"
                        content={`Share of N=${lockedRuns} independent 200-voter Monte Carlo election simulations won by this contender (zero market-odds input).`}
                        ariaLabel="Explain Swarm %"
                      />
                    </span>
                  </th>
                  <th className="py-2.5 px-3 text-right">
                    <span className="inline-flex items-center justify-end gap-1">
                      Kalshi %
                      <InfoTooltip
                        title="Pre-Lock Kalshi Quote"
                        content="Pre-cutoff implied win probability on Kalshi where an active contract existed; '—' means no contract was listed before lock."
                        ariaLabel="Explain Kalshi %"
                      />
                    </span>
                  </th>
                  <th className="py-2.5 px-3">Runner-Up</th>
                  <th className="py-2.5 pl-3 text-right">Voting System</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(218,179,98,0.10)] text-[13px]">
                {lockedRows.map((row) => (
                  <tr
                    key={row.categoryId}
                    className="transition hover:bg-[#211B16]/70"
                  >
                    <td className="py-3 pr-3 font-semibold text-[#F5EFE6]">
                      {row.categoryName}
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-semibold text-[#FFF2C2]">
                        {row.leaderName}
                      </span>
                      {row.leaderWork && row.leaderWork !== row.leaderName && (
                        <span className="ml-1.5 text-[12px] text-[#9E8F7D]">
                          ({row.leaderWork})
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular tabular-nums font-bold text-[#F5DF9F]">
                      {row.swarmPct.toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular tabular-nums text-[#D4C8B8]">
                      {row.kalshiPct !== null ? `${row.kalshiPct.toFixed(1)}%` : '—'}
                    </td>
                    <td className="py-3 px-3 text-[12px] text-[#B8AA98]">
                      {row.runnerUpName ? (
                        <span>
                          {row.runnerUpName}{' '}
                          <span className="font-mono-tabular tabular-nums text-[#D4C8B8]">
                            ({row.runnerUpPct.toFixed(1)}%)
                          </span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <InfoTooltip
                        title={row.votingShort}
                        content={row.votingExplanation}
                        ariaLabel={`Explain ${row.votingShort}`}
                        align="right"
                      >
                        <span className="inline-flex rounded-full border border-[rgba(218,179,98,0.22)] bg-[#211B16] px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#D4C8B8]">
                          {row.votingShort}
                        </span>
                      </InfoTooltip>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] text-[#9E8F7D]">
            — indicates no active pre-lock Kalshi or Polymarket contract for that category.
          </p>
        </section>
      )}

      {/* Two-Column Architecture Overview: Electorate Blocs | Tracked Categories */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="m3e-gala-card flex flex-col gap-3 p-4 lg:col-span-6 lg:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#E5B94E]" />
              <h2 className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
                Electorate Blocs (
                <span className="font-mono-tabular tabular-nums">
                  {electorate.blocs.length}
                </span>{' '}
                Blocs ·{' '}
                <span className="font-mono-tabular tabular-nums">
                  {manifest.electorateSize}
                </span>{' '}
                Synthetic Voters)
              </h2>
            </div>
            <span className="font-mono-tabular text-[11px] text-[#9E8F7D]">
              {manifest.venue}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {electorate.blocs.map((b) => (
              <div
                key={b.id}
                className="rounded-lg border border-[rgba(218,179,98,0.16)] bg-[#211B16] p-3.5 lg:rounded-xl"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: b.color }}
                    />
                    <span className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#F5EFE6]">
                      {b.name}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono-tabular tabular-nums text-[12px] font-bold text-[#F5DF9F]">
                    {b.share.toFixed(0)}%
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-[12px] leading-snug text-[#B8AA98]">
                  {b.publicBeat}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="m3e-gala-card flex flex-col gap-3 p-4 lg:col-span-6 lg:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#E5B94E]" />
              <h2 className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
                Tracked Categories (
                <span className="font-mono-tabular tabular-nums">
                  {categories.categories.length}
                </span>{' '}
                Categories ·{' '}
                {isLocked
                  ? 'Locked Pre-Cutoff'
                  : isVerifiedDossier
                  ? 'Verified Contenders'
                  : 'Dossier In Progress'}
                )
              </h2>
            </div>

            <InfoTooltip
              title="Zero-Leak Firewall Verified"
              content="Only verified pre-cutoff facts enter voter prompts. Zero Kalshi or Polymarket odds are ever shown to synthetic voters."
              ariaLabel="Explain Zero-Leak Firewall Verified"
              align="right"
            >
              <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold text-[#34D399]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Zero-Leak Firewall Verified
              </span>
            </InfoTooltip>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {categories.categories.map((cat) => {
              const catVoting = getVotingSystemMeta(
                cat.votingSystem || manifest.votingSystem
              );
              return (
                <div
                  key={cat.id}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-[rgba(218,179,98,0.16)] bg-[#211B16] p-3.5 lg:rounded-xl"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#F5EFE6]">
                      {cat.name}
                    </div>
                    <span className="shrink-0 rounded-full border border-[rgba(218,179,98,0.24)] bg-[#191511] px-2.5 py-0.5 font-mono-tabular tabular-nums text-[11px] font-semibold text-[#F5DF9F]">
                      {cat.nominees.length}{' '}
                      {isLocked ? 'Locked' : isVerifiedDossier ? 'Verified' : 'TBD'}
                    </span>
                  </div>

                  <div className="text-[11px] text-[#9E8F7D]">
                    {cat.nominationSlots
                      ? `Top ${cat.nominationSlots} slots · ${
                          cat.eligibleBranches?.length ?? 6
                        } eligible branches`
                      : `${cat.marqueeGroup} · ${catVoting.shortLabel}`}
                  </div>

                  {(isVerifiedDossier || isLocked) && (
                    <div className="line-clamp-2 text-[12px] leading-snug text-[#D4C8B8]">
                      {cat.nominees
                        .slice(0, 4)
                        .map((n) => n.name.split(' — ')[0])
                        .join(' · ')}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
};
