import React, { useMemo } from 'react';
import { Info, ShieldCheck, Swords } from 'lucide-react';
import { GLOBES_DATA } from '../data/globes2027';
import { NEWS_SHOCK_OPTIONS } from '../sim/engine';
import type {
  CategoryId,
  NewsShockId,
  ReplaySeed,
  ScenarioId,
  SweepBenchmark,
} from '../sim/types';
import { InfoTooltip } from './InfoTooltip';

export interface HeadToHeadSideCardProps {
  replay: ReplaySeed;
  sweepV12: SweepBenchmark | null;
  activeCategoryId: CategoryId;
  onSelectCategory: (catId: CategoryId) => void;
  scenarioId: ScenarioId;
  roundIndex: number;
  newsShock: NewsShockId;
  mode: 'replay' | 'live';
}

const SCENARIO_SHORT_LABELS: Record<ScenarioId, string> = {
  'baseline-consensus': 'Baseline',
  'heavy-precursor-momentum': 'Critics Surge',
  'international-bloc-split': 'Int’l Split',
  'star-power-fyc-surge': 'FYC Star Blitz',
};

export const HeadToHeadSideCard: React.FC<HeadToHeadSideCardProps> = ({
  replay,
  sweepV12,
  activeCategoryId,
  onSelectCategory,
  scenarioId,
  roundIndex,
  newsShock,
  mode,
}) => {
  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];
  const activeShockMeta = NEWS_SHOCK_OPTIONS.find((s) => s.id === newsShock);

  const { rows, agreeCount, splitCount, overallMae } = useMemo(() => {
    let agree = 0;
    let totalAbsErr = 0;
    let totalNominees = 0;

    const computed = GLOBES_DATA.categories.map((cat) => {
      const winProbs =
        mode === 'replay' &&
        scenarioId === 'baseline-consensus' &&
        newsShock === 'NONE' &&
        sweepV12?.categories?.[cat.id]
          ? sweepV12.categories[cat.id].winPct
          : replay.scenarioWinProbs[cat.id];

      const sortedBySwarm = [...cat.nominees].sort(
        (a, b) => (winProbs[b.id] ?? 0) - (winProbs[a.id] ?? 0) || b.kalshi - a.kalshi
      );
      const sortedByKalshi = [...cat.nominees].sort(
        (a, b) => b.kalshi - a.kalshi || (winProbs[b.id] ?? 0) - (winProbs[a.id] ?? 0)
      );

      const swarmLeader = sortedBySwarm[0];
      const kalshiLeader = sortedByKalshi[0];
      const swarmLeaderPct = winProbs[swarmLeader.id] ?? 0;
      const swarmLeaderKalshiPct = swarmLeader.kalshi;
      const kalshiLeaderSwarmPct = winProbs[kalshiLeader.id] ?? 0;
      const edgeOnSwarmLeader = Number((swarmLeaderPct - swarmLeaderKalshiPct).toFixed(1));
      const leadersAgree = swarmLeader.id === kalshiLeader.id;

      if (leadersAgree) agree += 1;

      for (const nom of cat.nominees) {
        totalAbsErr += Math.abs((winProbs[nom.id] ?? 0) - nom.kalshi);
        totalNominees += 1;
      }

      return {
        catId: cat.id,
        shortName: cat.shortName,
        name: cat.name,
        swarmLeader,
        kalshiLeader,
        swarmLeaderPct,
        swarmLeaderKalshiPct,
        kalshiLeaderSwarmPct,
        edgeOnSwarmLeader,
        leadersAgree,
      };
    });

    return {
      rows: computed,
      agreeCount: agree,
      splitCount: computed.length - agree,
      overallMae: totalNominees > 0 ? totalAbsErr / totalNominees : 0,
    };
  }, [mode, scenarioId, newsShock, sweepV12, replay]);

  const activeRow = rows.find((r) => r.catId === activeCategoryId) ?? rows[0];

  return (
    <aside
      aria-label="Live head-to-head: Swarm predictions versus Kalshi"
      className="hidden lg:block lg:sticky lg:top-[108px] self-start"
    >
      <div className="m3e-gala-card flex max-h-[calc(100vh-124px)] flex-col overflow-hidden shadow-[0_18px_44px_rgba(0,0,0,0.52)]">
        {/* Card Header */}
        <div className="shrink-0 border-b border-[rgba(218,179,98,0.16)] px-4 pt-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Swords className="h-3.5 w-3.5 shrink-0 text-[#E5B94E]" aria-hidden="true" />
              <span className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
                Live Head-to-Head
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono-tabular text-[11px] font-semibold ${
                  mode === 'live'
                    ? 'border-[#10B981]/35 bg-[#10B981]/12 text-[#34D399]'
                    : 'border-[#E5B94E]/35 bg-[#2A2014] text-[#F5DF9F]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    mode === 'live' ? 'bg-[#10B981] animate-pulse' : 'bg-[#E5B94E]'
                  }`}
                />
                R{currentRound.roundNumber}/4
              </span>
              <InfoTooltip
                title="Swarm vs. Kalshi Head-to-Head"
                content="Stays visible as you scroll so you can compare our firewalled 200-voter Swarm favorites against pre-lock Kalshi market leaders across all 7 Golden Globes races. Click any row to jump to that category."
                ariaLabel="Explain Live Head-to-Head card"
                side="bottom"
                align="right"
              >
                <Info className="h-3.5 w-3.5 text-[#9E8F7D] hover:text-[#E5B94E]" />
              </InfoTooltip>
            </div>
          </div>

          <div className="mt-1 flex items-baseline justify-between gap-2">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#F5EFE6]">
              Swarm vs. Kalshi
            </h2>
            <span className="font-mono-tabular text-[11px] text-[#9E8F7D]">
              {SCENARIO_SHORT_LABELS[scenarioId]}
            </span>
          </div>

          {newsShock !== 'NONE' && activeShockMeta && (
            <div className="m3e-shock-pulse mt-2 rounded-lg border border-[#E5B94E]/40 bg-[#4A121C]/80 px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-[#FFF2C2]">
              ⚡ {activeShockMeta.shortLabel}
            </div>
          )}

          {/* Compact Scoreboard Metrics */}
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-[rgba(218,179,98,0.16)] bg-[#211B16] px-2.5 py-2">
              <div className="text-[11px] font-medium text-[#9E8F7D]">#1 Pick Match</div>
              <div className="mt-0.5 flex items-baseline gap-1.5 font-mono-tabular tabular-nums">
                <span className="text-[14px] font-bold text-[#F5EFE6]">
                  {agreeCount}/{rows.length}
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    splitCount > 0 ? 'text-[#F5B8C2]' : 'text-[#34D399]'
                  }`}
                >
                  {splitCount > 0 ? `${splitCount} Split` : 'Aligned'}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[rgba(218,179,98,0.16)] bg-[#211B16] px-2.5 py-2">
              <div className="text-[11px] font-medium text-[#9E8F7D]">Avg Gap (MAE)</div>
              <div className="mt-0.5 flex items-baseline gap-1 font-mono-tabular tabular-nums">
                <span className="text-[14px] font-bold text-[#F6D87A]">
                  {overallMae.toFixed(1)}pp
                </span>
                <span className="text-[11px] text-[#9E8F7D]">all 7</span>
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Body: Active Spotlight + All 7 Categories */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {/* Active Category Spotlight */}
          {activeRow && (
            <div className="rounded-xl border border-[#E5B94E]/35 bg-[#241D14]/90 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-eyebrow text-[11px] font-semibold text-[#F6D87A]">
                  Active · {activeRow.shortName}
                </span>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 font-mono-tabular text-[11px] font-semibold ${
                    activeRow.leadersAgree
                      ? 'border-[#10B981]/35 bg-[#10B981]/14 text-[#34D399]'
                      : 'border-[#D9465F]/45 bg-[#5E1624] text-[#FFD0D8]'
                  }`}
                >
                  {activeRow.leadersAgree ? 'AGREE' : 'SPLIT CALL'}
                </span>
              </div>

              <div className="mt-2 space-y-2">
                {/* Swarm #1 Bar */}
                <div>
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="truncate font-semibold text-[#F5EFE6]">
                      <span className="mr-1 font-mono-tabular text-[11px] text-[#E5B94E]">
                        SWARM
                      </span>
                      {activeRow.swarmLeader.name}
                    </span>
                    <span className="shrink-0 font-mono-tabular tabular-nums font-bold text-[#F6D87A]">
                      {activeRow.swarmLeaderPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#16120E]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#D1A032] to-[#F6D87A] transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(4, activeRow.swarmLeaderPct))}%` }}
                    />
                  </div>
                </div>

                {/* Kalshi #1 Bar */}
                <div>
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="truncate font-medium text-[#D4C8B8]">
                      <span className="mr-1 font-mono-tabular text-[11px] text-[#9E8F7D]">
                        KALSHI
                      </span>
                      {activeRow.kalshiLeader.name}
                    </span>
                    <span className="shrink-0 font-mono-tabular tabular-nums font-semibold text-[#E8DED0]">
                      {activeRow.kalshiLeader.kalshi.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#16120E]">
                    <div
                      className="h-full rounded-full bg-[#9E8F7D] transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(4, activeRow.kalshiLeader.kalshi))}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Direct Edge Readout on Swarm Pick */}
                <div className="flex items-center justify-between gap-2 border-t border-[rgba(218,179,98,0.14)] pt-2 text-[11px]">
                  <span className="truncate text-[#B8AA98]">
                    Edge on {activeRow.swarmLeader.name}
                  </span>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 font-mono-tabular tabular-nums font-semibold ${
                      activeRow.edgeOnSwarmLeader >= 0
                        ? 'border-[#10B981]/30 bg-[rgba(16,185,129,0.16)] text-[#10B981]'
                        : 'border-[#F87171]/30 bg-[rgba(239,68,68,0.16)] text-[#F87171]'
                    }`}
                  >
                    {activeRow.edgeOnSwarmLeader >= 0 ? '+' : ''}
                    {activeRow.edgeOnSwarmLeader.toFixed(1)}pp
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* All 7 Races Head-to-Head List */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-[#9E8F7D]">
              <span>All 7 Races (click to switch)</span>
              <span className="font-mono-tabular">Swarm · Kalshi</span>
            </div>

            <div className="space-y-1.5">
              {rows.map((row) => {
                const isSelected = row.catId === activeCategoryId;
                const isPos = row.edgeOnSwarmLeader >= 0;

                return (
                  <button
                    key={row.catId}
                    type="button"
                    onClick={() => onSelectCategory(row.catId)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`w-full rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                      isSelected
                        ? 'border-[#E5B94E]/50 bg-[#2A2116] shadow-[0_0_14px_rgba(229,185,78,0.10)]'
                        : 'border-[rgba(218,179,98,0.12)] bg-[#211B16]/80 hover:border-[rgba(218,179,98,0.28)] hover:bg-[#27201A]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate text-[11.5px] font-semibold ${
                          isSelected ? 'text-[#FFF2C2]' : 'text-[#D4C8B8]'
                        }`}
                      >
                        {row.shortName}
                      </span>
                      <span
                        className={`shrink-0 font-mono-tabular tabular-nums text-[11px] font-semibold ${
                          isPos ? 'text-[#10B981]' : 'text-[#F87171]'
                        }`}
                      >
                        {isPos ? '+' : ''}
                        {row.edgeOnSwarmLeader.toFixed(1)}pp
                      </span>
                    </div>

                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate text-[#F5EFE6]">
                        {row.leadersAgree ? (
                          row.swarmLeader.name
                        ) : (
                          <>
                            <span className="text-[#F6D87A]">{row.swarmLeader.name}</span>
                            <span className="text-[#9E8F7D]"> vs </span>
                            <span className="text-[#D4C8B8]">{row.kalshiLeader.name}</span>
                          </>
                        )}
                      </span>
                      <span className="shrink-0 font-mono-tabular tabular-nums text-[11px]">
                        <strong className="text-[#F6D87A]">{row.swarmLeaderPct.toFixed(1)}%</strong>
                        <span className="text-[#9E8F7D]"> / </span>
                        <span className="text-[#D4C8B8]">
                          {row.swarmLeaderKalshiPct.toFixed(1)}%
                        </span>
                      </span>
                    </div>

                    {/* Dual Comparison Micro-Bars (Swarm vs Kalshi on Swarm Leader) */}
                    <div className="mt-1.5 space-y-0.5">
                      <div className="h-1 w-full overflow-hidden rounded-full bg-[#16120E]">
                        <div
                          className="h-full rounded-full bg-[#E5B94E]"
                          style={{ width: `${Math.min(100, Math.max(3, row.swarmLeaderPct))}%` }}
                        />
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-[#16120E]">
                        <div
                          className="h-full rounded-full bg-[#9E8F7D]/85"
                          style={{
                            width: `${Math.min(100, Math.max(3, row.swarmLeaderKalshiPct))}%`,
                          }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Card Footer */}
        <div className="shrink-0 border-t border-[rgba(218,179,98,0.14)] bg-[#191511]/90 px-4 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[#B8AA98]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#E5B94E]" aria-hidden="true" />
            <span>Zero-Leak Firewall · Pre-Jan 2 Lock</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
