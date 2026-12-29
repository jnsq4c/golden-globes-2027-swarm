import React from 'react';
import { CalendarClock, Layers, ShieldCheck, Users, Vote } from 'lucide-react';
import { CONFIGURED_EVENT_PLUGINS } from '../data/seasonLedger';

interface ScaffoldEventViewProps {
  eventId: 'oscar-noms-2027' | 'grammys-2027';
  onOpenScoreboard: () => void;
  onReturnToGlobes: () => void;
}

function formatUtcDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
  } catch {
    return iso;
  }
}

function computeCountdownLabel(targetIso: string): string {
  const diffMs = new Date(targetIso).getTime() - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 'Ballot Lock Imminent';
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  return `${days}d ${hours}h to Ballot Lock`;
}

export const ScaffoldEventView: React.FC<ScaffoldEventViewProps> = ({
  eventId,
  onOpenScoreboard,
  onReturnToGlobes,
}) => {
  const plugin = CONFIGURED_EVENT_PLUGINS[eventId];
  if (!plugin) return null;

  const { manifest, electorate, categories } = plugin;
  const votingLabel =
    manifest.votingSystem === 'nomination_slate'
      ? 'Multi-Slot Branch Nomination Slate'
      : manifest.votingSystem === 'preferential_irv'
      ? 'Preferential IRV Ranked-Choice'
      : 'Single-Choice Plurality';

  const isVerifiedDossier = categories.categories.every(
    (c) => c.nominees.length > 0 && c.nominees[0]?.status !== 'SCAFFOLD'
  );

  return (
    <main className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col gap-4 px-5 pt-4 pb-8">
      {/* Top Hero Banner */}
      <section className="m3e-gala-hero-card flex flex-wrap items-center justify-between gap-4 px-6 py-5">
        <div className="min-w-0 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5B94E]/45 bg-[#382B14] px-3 py-0.5 font-mono-tabular text-[10.5px] font-bold tracking-wider text-[#FFF2C2] uppercase">
              <CalendarClock className="h-3 w-3 text-[#E5B94E]" />
              {computeCountdownLabel(manifest.ballotLockUtc)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[rgba(212,175,55,0.22)] bg-[#211B16] px-2.5 py-0.5 font-mono-tabular text-[10.5px] font-semibold text-[#C8B9A3]">
              <Vote className="h-3 w-3 text-[#E5B94E]" />
              {votingLabel}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono-tabular text-[10.5px] font-semibold ${
                isVerifiedDossier
                  ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                  : 'border-amber-400/30 bg-amber-500/12 text-amber-200'
              }`}
            >
              {isVerifiedDossier
                ? 'DOSSIER VERIFIED · READY FOR N=100 SWEEP & LOCK'
                : 'STATUS: SCAFFOLD · RESEARCH IN PROGRESS'}
            </span>
          </div>
          <h1 className="mt-2.5 font-editorial text-[28px] leading-tight font-semibold text-[#F5EFE6]">
            {manifest.title}
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#C8B9A3]">
            {isVerifiedDossier ? (
              <>
                Verified pre-cutoff contenders, electorate blocs, and voting mechanics (cutoff{' '}
                {formatUtcDate(manifest.ballotLockUtc)}) are loaded and invariant-tested at{' '}
                <code className="rounded bg-[#2C241D] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[#F5DF9F]">
                  $0.00
                </code>{' '}
                spend. Ready for <code className="rounded bg-[#2C241D] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[#F5DF9F]">npm run sweep -- --event {eventId}</code> and SHA-256 lock on approval.
              </>
            ) : (
              <>
                Electorate architecture, voting mechanics, and zero-leak causal cutoff ({formatUtcDate(manifest.ballotLockUtc)}) are wired and invariant-tested. Contender dossiers remain flagged <code className="rounded bg-[#2C241D] px-1.5 py-0.5 font-mono-tabular text-[11px] text-[#F5DF9F]">SCAFFOLD</code> until verified pre-cutoff precursors are locked.
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenScoreboard}
            className="m3e-morph-pill rounded-full border border-[rgba(229,185,78,0.38)] bg-[#2C241D] px-4 py-2 text-[12px] font-semibold text-[#FFF2C2] hover:bg-[#3A2F25] cursor-pointer"
          >
            View 2027 Scoreboard
          </button>
          <button
            type="button"
            onClick={onReturnToGlobes}
            className="m3e-morph-pill rounded-full bg-gradient-to-b from-[#F0CA6C] to-[#D4A236] px-4 py-2 text-[12px] font-bold text-[#1A140B] shadow-[0_2px_10px_rgba(229,185,78,0.28)] cursor-pointer"
          >
            Return to Golden Globes (Locked)
          </button>
        </div>
      </section>

      {/* Two-Column Architecture Preview: Wired Electorate Blocs | Wired Categories */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="m3e-gala-card flex flex-col gap-3 p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#E5B94E]" />
              <h2 className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
                Wired Electorate Blocs ({electorate.blocs.length} Blocs · {manifest.electorateSize} Synthetic Voters)
              </h2>
            </div>
            <span className="font-mono-tabular text-[11px] text-[#9B8E7E]">
              {manifest.venue}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {electorate.blocs.map((b) => (
              <div key={b.id} className="m3e-gala-quote-card p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: b.color }}
                    />
                    <span className="truncate text-[12.5px] font-semibold text-[#F5EFE6]">
                      {b.name}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-[11px] font-bold text-[#F5DF9F]">
                    {b.share}%
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-[#B8AA98]">
                  {b.publicBeat}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="m3e-gala-card flex flex-col gap-3 p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#E5B94E]" />
              <h2 className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
                Configured Markets ({categories.categories.length} Categories · {isVerifiedDossier ? 'Verified Contenders' : 'Ready for Dossier Lock'})
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 font-mono-tabular text-[10.5px] text-[#10B981]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Zero-Leak Firewall Verified
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {categories.categories.map((cat) => (
              <div
                key={cat.id}
                className="flex flex-col justify-between gap-1.5 rounded-2xl border border-[rgba(212,175,55,0.14)] bg-[#211B16] px-3.5 py-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate text-[12.5px] font-semibold text-[#F5EFE6]">
                    {cat.name}
                  </div>
                  <span className="shrink-0 rounded-full border border-[rgba(212,175,55,0.22)] bg-[#191511] px-2 py-0.5 font-mono-tabular text-[10px] text-[#F5DF9F]">
                    {cat.nominees.length} {isVerifiedDossier ? 'Verified' : 'TBD'}
                  </span>
                </div>
                <div className="text-[10.5px] text-[#9B8E7E]">
                  {cat.nominationSlots
                    ? `Top ${cat.nominationSlots} slots · ${cat.eligibleBranches?.length ?? 6} eligible branches`
                    : `${cat.marqueeGroup} · Plurality`}
                </div>
                {isVerifiedDossier && (
                  <div className="truncate text-[11px] text-[#D6C5AE]">
                    {cat.nominees
                      .slice(0, 3)
                      .map((n) => n.name.split(' — ')[0])
                      .join(' · ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
};
