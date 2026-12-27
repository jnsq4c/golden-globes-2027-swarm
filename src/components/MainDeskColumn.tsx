import React, { useMemo } from 'react';
import { getCategory } from '../data/globes2027';
import { NEWS_SHOCK_OPTIONS } from '../sim/engine';
import type {
  CategoryId,
  NewsShockId,
  ReplaySeed,
  ScenarioId,
  SweepBenchmark,
} from '../sim/types';

export const NOMINEE_PALETTE = [
  '#D97706', // #1 Frontrunner — Warm Golden Globes Amber
  '#1E3A8A', // #2 Challenger — Deep Editorial Navy
  '#64748B', // #3 — Muted Slate
  '#10B981', // #4 — Emerald
  '#EAB308', // #5 — Goldenrod
  '#F43F5E', // #6 — Rose
];

interface MainDeskColumnProps {
  replay: ReplaySeed;
  sweepV12: SweepBenchmark | null;
  categoryId: CategoryId;
  scenarioId: ScenarioId;
  roundIndex: number;
  onRoundChange: (idx: number) => void;
  newsShock: NewsShockId;
}

/** NYT-style interactive Semicircular Forecast Needle (0% -> 100%) */
const ForecastNeedle: React.FC<{
  leaderName: string;
  probability: number;
}> = ({ leaderName, probability }) => {
  const clamped = Math.max(0, Math.min(100, probability));
  // Angle from -90deg (left, 0%) to +90deg (right, 100%)
  const needleDeg = -90 + (clamped / 100) * 180;

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="w-full text-left text-[12px] font-bold text-[#0F172A] mb-1">
        Forecast Needle
      </div>
      <div className="relative flex flex-col items-center">
        <svg viewBox="0 0 220 122" className="w-[196px] h-[108px] overflow-visible">
          {/* Outer segmented semicircular gauge track */}
          {/* Left arc (0-35%, warm amber) */}
          <path
            d="M 24 106 A 86 86 0 0 1 73 28"
            fill="none"
            stroke="#F59E0B"
            strokeWidth="12"
            strokeLinecap="butt"
            opacity="0.72"
          />
          {/* Middle arc (35-65%, light neutral slate) */}
          <path
            d="M 76 27 A 86 86 0 0 1 144 27"
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="12"
            strokeLinecap="butt"
          />
          {/* Right arc (65-100%, deep editorial navy) */}
          <path
            d="M 147 28 A 86 86 0 0 1 196 106"
            fill="none"
            stroke="#1E3A8A"
            strokeWidth="12"
            strokeLinecap="butt"
            opacity="0.78"
          />

          {/* Subtle inner guide arc */}
          <path
            d="M 42 106 A 68 68 0 0 1 178 106"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="1.5"
          />

          {/* 50% vertical center tick */}
          <line x1="110" y1="14" x2="110" y2="30" stroke="#94A3B8" strokeWidth="1.5" />

          {/* 0% and 100% labels */}
          <text
            x="16"
            y="108"
            textAnchor="end"
            fill="#64748B"
            fontSize="10"
            fontFamily="JetBrains Mono, ui-monospace, monospace"
          >
            0%
          </text>
          <text
            x="204"
            y="108"
            textAnchor="start"
            fill="#64748B"
            fontSize="10"
            fontFamily="JetBrains Mono, ui-monospace, monospace"
          >
            100%
          </text>

          {/* Animated spring-damped needle */}
          <g
            style={{
              transformOrigin: '110px 106px',
              transform: `rotate(${needleDeg}deg)`,
              transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <polygon points="107,106 113,106 110.8,24 109.2,24" fill="#0F172A" />
            <circle cx="110" cy="106" r="7" fill="#0F172A" />
            <circle cx="110" cy="106" r="2.5" fill="#F8FAFC" />
          </g>
        </svg>

        <div className="mt-0.5 text-center text-[12px] font-bold text-[#0F172A] font-mono-tabular">
          <span className="font-sans">{leaderName}</span> · {clamped.toFixed(1)}% Probability
        </div>
      </div>
    </div>
  );
};

export const MainDeskColumn: React.FC<MainDeskColumnProps> = ({
  replay,
  sweepV12,
  categoryId,
  scenarioId,
  roundIndex,
  onRoundChange,
  newsShock,
}) => {
  const category = getCategory(categoryId);
  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];
  const activeShockMeta = NEWS_SHOCK_OPTIONS.find((s) => s.id === newsShock);

  // Use N=100 v1.2 Sweep for Baseline + NONE shock; use dynamic scenarioWinProbs for stress tests / shocks
  const activeWinProbs = useMemo(() => {
    if (
      scenarioId === 'baseline-consensus' &&
      newsShock === 'NONE' &&
      sweepV12?.categories?.[categoryId]
    ) {
      return sweepV12.categories[categoryId].winPct;
    }
    return replay.scenarioWinProbs[categoryId];
  }, [scenarioId, newsShock, sweepV12, categoryId, replay]);

  const sortedNominees = useMemo(() => {
    return [...category.nominees].sort((a, b) => {
      const aw = activeWinProbs[a.id] ?? 0;
      const bw = activeWinProbs[b.id] ?? 0;
      if (bw !== aw) return bw - aw;
      return b.kalshi - a.kalshi;
    });
  }, [category, activeWinProbs]);

  const leader = sortedNominees[0];
  const runnerUp = sortedNominees[1];
  const third = sortedNominees[2];

  // Blend slightly toward round shares during R1-R3 so the needle visibly breathes as rounds advance,
  // settling cleanly on exact N=100 probability at R4!
  const roundShares = currentRound.categoryShares[categoryId];
  const leaderSwarmPct = activeWinProbs[leader.id] ?? 0;
  const leaderRoundShare = roundShares[leader.id] ?? leaderSwarmPct;
  const needleProb =
    roundIndex === replay.rounds.length - 1
      ? leaderSwarmPct
      : Number((leaderSwarmPct * 0.72 + leaderRoundShare * 0.28).toFixed(1));

  // Build trajectory series across Round 1 -> Round 4 for top 3 contenders
  const trajectoryData = useMemo(() => {
    const topIds = [leader.id, runnerUp?.id, third?.id].filter(Boolean) as string[];
    const rounds = replay.rounds.map((r, idx) => {
      const shares = r.categoryShares[categoryId];
      const vals: Record<string, number> = {};
      for (const id of topIds) {
        const shareVal = shares[id] ?? 0;
        // Anchor Round 4 to activeWinProbs for seamless visual alignment with the table & split bar
        vals[id] =
          idx === replay.rounds.length - 1
            ? activeWinProbs[id] ?? shareVal
            : Number((shareVal * 0.65 + (activeWinProbs[id] ?? shareVal) * 0.35).toFixed(1));
      }
      return {
        roundNumber: r.roundNumber,
        label:
          idx === roundIndex
            ? `Round ${r.roundNumber} (Current)`
            : `Round ${r.roundNumber}`,
        vals,
      };
    });
    return { topIds, rounds };
  }, [replay.rounds, categoryId, leader.id, runnerUp?.id, third?.id, activeWinProbs, roundIndex]);

  // SVG Chart Geometry
  const chartW = 760;
  const chartH = 166;
  const padL = 42;
  const padR = 58;
  const padT = 16;
  const padB = 26;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const maxDataVal = useMemo(() => {
    let m = 60;
    for (const r of trajectoryData.rounds) {
      for (const v of Object.values(r.vals)) m = Math.max(m, v);
    }
    m = Math.max(m, leader.kalshi, runnerUp?.kalshi ?? 0);
    return Math.min(100, Math.ceil((m + 8) / 10) * 10);
  }, [trajectoryData, leader.kalshi, runnerUp?.kalshi]);

  const xForIdx = (idx: number) =>
    padL + (idx / Math.max(1, trajectoryData.rounds.length - 1)) * plotW;
  const yForVal = (val: number) =>
    padT + plotH - (Math.max(0, Math.min(maxDataVal, val)) / maxDataVal) * plotH;

  const yTicks = useMemo(() => {
    const step = maxDataVal <= 60 ? 10 : 20;
    const arr: number[] = [];
    for (let v = 0; v <= maxDataVal; v += step) arr.push(v);
    return arr;
  }, [maxDataVal]);

  const makePath = (nomId: string) =>
    trajectoryData.rounds
      .map((r, i) => `${i === 0 ? 'M' : 'L'} ${xForIdx(i).toFixed(1)} ${yForVal(r.vals[nomId] ?? 0).toFixed(1)}`)
      .join(' ');

  const leaderAreaPath = useMemo(() => {
    const line = makePath(leader.id);
    const lastX = xForIdx(trajectoryData.rounds.length - 1).toFixed(1);
    const firstX = xForIdx(0).toFixed(1);
    const baseY = (padT + plotH).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  }, [trajectoryData, leader.id, maxDataVal]);

  // Split bar display values (normalized to 100% cleanly across all 6 nominees)
  const splitSegments = useMemo(() => {
    const raw = sortedNominees.map((nom, idx) => ({
      nom,
      color: NOMINEE_PALETTE[idx] ?? '#94A3B8',
      pct: activeWinProbs[nom.id] ?? 0,
    }));
    const sum = raw.reduce((a, s) => a + s.pct, 0) || 100;
    return raw.map((s) => ({
      ...s,
      widthPct: (s.pct / sum) * 100,
    }));
  }, [sortedNominees, activeWinProbs]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3.5">
      {/* CARD 1: HEADLINE RACE & FORECAST NEEDLE */}
      <section className="card-editorial shrink-0 px-5 py-3.5">
        <div className="flex items-start justify-between gap-3 border-b border-[#F1F5F9] pb-2.5">
          <div>
            <h1 className="font-editorial text-[20px] font-bold leading-tight text-[#0F172A]">
              {category.name.replace('–', '—')}
            </h1>
            <p className="mt-0.5 text-[12px] text-[#64748B]">
              84th Golden Globes · Swarm Consensus vs Market Pricing · Round{' '}
              {currentRound.roundNumber} of {replay.rounds.length}
              {newsShock !== 'NONE' && activeShockMeta && (
                <span className="ml-2 rounded bg-[#FEF3C7] px-1.5 py-0.5 font-mono-tabular text-[10.5px] font-semibold text-[#B45309]">
                  Shock: {activeShockMeta.shortLabel}
                </span>
              )}
            </p>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 font-mono-tabular text-[10.5px] font-bold tracking-wider text-[#059669]">
            <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse" />
            LIVE FORECAST
          </span>
        </div>

        <div className="mt-3 grid grid-cols-12 items-center gap-4">
          {/* Left 4 cols: Semicircular Forecast Needle */}
          <div className="col-span-4 border-r border-[#F1F5F9] pr-4">
            <ForecastNeedle leaderName={leader.name} probability={needleProb} />
          </div>

          {/* Right 8 cols: Election-Desk Probability Split Bar */}
          <div className="col-span-8 flex flex-col justify-center">
            <div className="text-[12px] font-bold text-[#0F172A]">
              Election-Desk Probability Split
            </div>

            {/* 6-Nominee Color Legend */}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              {splitSegments.map(({ nom, color, pct }) => (
                <div key={nom.id} className="flex items-center gap-1.5 text-[11px] text-[#334155]">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span className="font-medium text-[#0F172A]">{nom.name}</span>
                  <span className="font-mono-tabular text-[#64748B]">({pct.toFixed(1)}%)</span>
                </div>
              ))}
            </div>

            {/* Segmented Horizontal Stacked Bar */}
            <div className="mt-3 flex h-12 w-full overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F1F5F9]">
              {splitSegments
                .filter((s) => s.widthPct > 0.3)
                .map(({ nom, color, pct, widthPct }) => (
                  <div
                    key={nom.id}
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: color,
                    }}
                    title={`${nom.name}: ${pct.toFixed(1)}%`}
                    className="flex h-full flex-col justify-center overflow-hidden border-r border-white/25 px-2.5 text-white transition-all duration-500 last:border-r-0"
                  >
                    {widthPct >= 17 ? (
                      <>
                        <span className="truncate text-[11px] font-semibold leading-tight opacity-95">
                          {nom.name}
                        </span>
                        <span className="font-mono-tabular text-[14px] font-extrabold leading-tight">
                          {pct.toFixed(1)}%
                        </span>
                      </>
                    ) : widthPct >= 6 ? (
                      <span className="text-center font-mono-tabular text-[11px] font-bold">
                        {pct.toFixed(0)}%
                      </span>
                    ) : null}
                  </div>
                ))}
            </div>
          </div>
        </div>
      </section>

      {/* CARD 2: PROBABILITY TRAJECTORY · KALSHI MARKET BENCHMARK OVERLAP */}
      <section className="card-editorial shrink-0 px-5 py-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[13.5px] font-bold text-[#0F172A]">
            Probability Trajectory · Kalshi Market Benchmark Overlap
          </h2>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[11px]">
            <span className="flex items-center gap-1.5 font-medium text-[#0F172A]">
              <span className="h-2 w-2 rounded-full bg-[#D97706]" />
              {leader.name} (Swarm){' '}
              <strong className="font-mono-tabular">{leaderSwarmPct.toFixed(1)}%</strong>
            </span>
            {runnerUp && (
              <span className="flex items-center gap-1.5 font-medium text-[#0F172A]">
                <span className="h-2 w-2 rounded-full bg-[#1E3A8A]" />
                {runnerUp.name} (Swarm){' '}
                <strong className="font-mono-tabular">
                  {(activeWinProbs[runnerUp.id] ?? 0).toFixed(1)}%
                </strong>
              </span>
            )}
            <span className="flex items-center gap-1.5 text-[#64748B]">
              <span className="inline-block w-3.5 border-t border-dashed border-[#D97706]" />
              Kalshi Ref ({leader.kalshi}%)
            </span>
            {runnerUp && (
              <span className="flex items-center gap-1.5 text-[#64748B]">
                <span className="inline-block w-3.5 border-t border-dashed border-[#1E3A8A]" />
                Kalshi Ref ({runnerUp.kalshi}%)
              </span>
            )}
          </div>
        </div>

        <div className="mt-2 w-full">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="h-[164px] w-full select-none"
            role="img"
            aria-label="Probability trajectory across Rounds 1 to 4 with Kalshi benchmarks"
          >
            <defs>
              <linearGradient id="leaderAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D97706" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#D97706" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines & Y axis labels */}
            {yTicks.map((val) => {
              const y = yForVal(val);
              return (
                <g key={val}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={chartW - padR}
                    y2={y}
                    stroke="#F1F5F9"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="#94A3B8"
                    fontSize="10"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                  >
                    {val}%
                  </text>
                </g>
              );
            })}

            {/* Active Round vertical highlight band */}
            <line
              x1={xForIdx(roundIndex)}
              y1={padT}
              x2={xForIdx(roundIndex)}
              y2={padT + plotH}
              stroke="#E2E8F0"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />

            {/* Horizontal dashed Kalshi Market Ref lines (Top 2, with anti-collision label spacing) */}
            {(() => {
              const yLeaderRef = yForVal(leader.kalshi);
              const yRunnerRef = runnerUp ? yForVal(runnerUp.kalshi) : null;
              let leaderLabelY =
                yRunnerRef !== null && yLeaderRef > yRunnerRef
                  ? Math.min(padT + plotH - 3, yLeaderRef + 11)
                  : Math.max(padT + 9, yLeaderRef - 4);
              let runnerLabelY =
                yRunnerRef !== null
                  ? yRunnerRef > yLeaderRef
                    ? Math.min(padT + plotH - 3, yRunnerRef + 11)
                    : Math.max(padT + 9, yRunnerRef - 4)
                  : 0;
              if (yRunnerRef !== null && Math.abs(leaderLabelY - runnerLabelY) < 14) {
                const mid = (leaderLabelY + runnerLabelY) / 2;
                if (leaderLabelY <= runnerLabelY) {
                  leaderLabelY = Math.max(padT + 9, mid - 7.5);
                  runnerLabelY = Math.min(padT + plotH - 3, mid + 7.5);
                } else {
                  runnerLabelY = Math.max(padT + 9, mid - 7.5);
                  leaderLabelY = Math.min(padT + plotH - 3, mid + 7.5);
                }
              }

              return (
                <>
                  <g>
                    <line
                      x1={padL}
                      y1={yLeaderRef}
                      x2={chartW - padR}
                      y2={yLeaderRef}
                      stroke="#D97706"
                      strokeWidth="1.2"
                      strokeDasharray="4 4"
                      opacity="0.7"
                    />
                    <text
                      x={padL + 4}
                      y={leaderLabelY}
                      fill="#B45309"
                      fontSize="9.5"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                    >
                      Kalshi Ref: {leader.kalshi.toFixed(1)}%
                    </text>
                  </g>

                  {runnerUp && yRunnerRef !== null && (
                    <g>
                      <line
                        x1={padL}
                        y1={yRunnerRef}
                        x2={chartW - padR}
                        y2={yRunnerRef}
                        stroke="#1E3A8A"
                        strokeWidth="1.2"
                        strokeDasharray="4 4"
                        opacity="0.65"
                      />
                      <text
                        x={padL + 4}
                        y={runnerLabelY}
                        fill="#1E3A8A"
                        fontSize="9.5"
                        fontWeight="600"
                        fontFamily="JetBrains Mono, ui-monospace, monospace"
                      >
                        Kalshi Ref: {runnerUp.kalshi.toFixed(1)}%
                      </text>
                    </g>
                  )}
                </>
              );
            })()}

            {/* Leader translucent area fill */}
            <path d={leaderAreaPath} fill="url(#leaderAreaGrad)" />

            {/* 3rd contender subtle dashed trajectory */}
            {third && (
              <path
                d={makePath(third.id)}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            )}

            {/* Runner-up trajectory */}
            {runnerUp && (
              <path
                d={makePath(runnerUp.id)}
                fill="none"
                stroke="#1E3A8A"
                strokeWidth="2.2"
              />
            )}

            {/* Leader trajectory */}
            <path d={makePath(leader.id)} fill="none" stroke="#D97706" strokeWidth="2.5" />

            {/* Interactive data points & X-axis round labels */}
            {trajectoryData.rounds.map((r, i) => {
              const cx = xForIdx(i);
              const isCur = i === roundIndex;
              return (
                <g
                  key={r.roundNumber}
                  onClick={() => onRoundChange(i)}
                  className="cursor-pointer"
                >
                  {/* Invisible hit column */}
                  <rect
                    x={cx - 42}
                    y={padT}
                    width={84}
                    height={plotH + padB}
                    fill="transparent"
                  />
                  {third && (
                    <circle
                      cx={cx}
                      cy={yForVal(r.vals[third.id] ?? 0)}
                      r={isCur ? 4 : 3}
                      fill="#64748B"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  )}
                  {runnerUp && (
                    <circle
                      cx={cx}
                      cy={yForVal(r.vals[runnerUp.id] ?? 0)}
                      r={isCur ? 5 : 3.8}
                      fill="#1E3A8A"
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={yForVal(r.vals[leader.id] ?? 0)}
                    r={isCur ? 5.5 : 4}
                    fill="#D97706"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <text
                    x={cx}
                    y={chartH - 6}
                    textAnchor="middle"
                    fill={isCur ? '#0F172A' : '#64748B'}
                    fontSize="10.5"
                    fontWeight={isCur ? '700' : '500'}
                  >
                    {r.label}
                  </text>
                </g>
              );
            })}

            {/* Right-hand bold end labels (with anti-collision spacing >= 16px) */}
            {(() => {
              const lastRound = trajectoryData.rounds[trajectoryData.rounds.length - 1];
              let y1 = yForVal(lastRound.vals[leader.id] ?? 0) + 4;
              let y2 = runnerUp ? yForVal(lastRound.vals[runnerUp.id] ?? 0) + 4 : 0;
              if (runnerUp && Math.abs(y1 - y2) < 16) {
                const mid = (y1 + y2) / 2;
                if (y1 <= y2) {
                  y1 = Math.max(padT + 10, mid - 8.5);
                  y2 = Math.min(padT + plotH, mid + 8.5);
                } else {
                  y2 = Math.max(padT + 10, mid - 8.5);
                  y1 = Math.min(padT + plotH, mid + 8.5);
                }
              }
              return (
                <>
                  <text
                    x={chartW - padR + 8}
                    y={y1}
                    fill="#D97706"
                    fontSize="12"
                    fontWeight="800"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                  >
                    {leaderSwarmPct.toFixed(1)}%
                  </text>
                  {runnerUp && (
                    <text
                      x={chartW - padR + 8}
                      y={y2}
                      fill="#1E3A8A"
                      fontSize="12"
                      fontWeight="800"
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                    >
                      {(activeWinProbs[runnerUp.id] ?? 0).toFixed(1)}%
                    </text>
                  )}
                </>
              );
            })()}
          </svg>
        </div>
      </section>

      {/* CARD 3: ELECTION RESULTS & MARKET PRICING MATRIX */}
      <section className="card-editorial flex min-h-0 flex-1 flex-col overflow-hidden px-5 py-3">
        <div className="mb-2 flex items-baseline justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-[13.5px] font-bold text-[#0F172A]">
              Election Results & Market Pricing Matrix
            </h2>
            <p className="text-[11px] text-[#64748B]">
              N=200 Voters · {scenarioId === 'baseline-consensus' && newsShock === 'NONE' ? 'N=100 Monte Carlo Lock' : 'Live Scenario Rollout'} · Kalshi Vol {category.kalshiVolume}
            </p>
          </div>
          <span className="font-mono-tabular text-[10.5px] text-[#64748B]">
            Pre-Jan 2 KPMG Cutoff
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-y border-[#E2E8F0] bg-[#F8FAFC] font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="py-1.5 pl-2.5 pr-2">Nominee</th>
                <th className="py-1.5 px-2 text-right">Swarm %</th>
                <th className="py-1.5 px-2 text-right">Kalshi %</th>
                <th className="py-1.5 px-2 text-right">Polymarket %</th>
                <th className="py-1.5 pl-2 pr-2.5 text-right">Edge (vs Kalshi)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {sortedNominees.map((nom, idx) => {
                const swarmPct = activeWinProbs[nom.id] ?? 0;
                const edge = Number((swarmPct - nom.kalshi).toFixed(1));
                const dotColor = NOMINEE_PALETTE[idx] ?? '#94A3B8';
                const isPos = edge >= 0;

                return (
                  <tr
                    key={nom.id}
                    className="transition hover:bg-[#F8FAFC]"
                    title={`${nom.precursors} — ${nom.winPath}`}
                  >
                    <td className="py-2 pl-2.5 pr-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: dotColor }}
                        />
                        <span className="text-[12.5px] font-semibold text-[#0F172A]">
                          {nom.name}
                        </span>
                        {nom.film !== nom.name && (
                          <span className="hidden xl:inline text-[11px] text-[#64748B]">
                            · {nom.film}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right font-mono-tabular text-[12.5px] font-bold text-[#0F172A]">
                      {swarmPct.toFixed(1)}%
                    </td>
                    <td className="py-2 px-2 text-right font-mono-tabular text-[12px] text-[#475569]">
                      {nom.kalshi.toFixed(1)}%
                    </td>
                    <td className="py-2 px-2 text-right font-mono-tabular text-[12px] text-[#475569]">
                      {nom.polymarket != null ? `${nom.polymarket.toFixed(1)}%` : '—'}
                    </td>
                    <td className="py-2 pl-2 pr-2.5 text-right">
                      <span
                        className={`inline-block min-w-[62px] rounded-full px-2 py-0.5 text-center font-mono-tabular text-[11px] font-bold text-white ${
                          isPos ? 'bg-[#10B981]' : 'bg-[#EF4444]'
                        }`}
                      >
                        {isPos ? '+' : ''}
                        {edge.toFixed(1)}pp
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
