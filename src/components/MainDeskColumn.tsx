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

export const M3E_NOMINEE_PALETTE = [
  '#C96A00', // #1 Frontrunner — M3E Primary Amber/Gold
  '#3B28A8', // #2 Challenger — M3E Secondary Indigo-Plum
  '#B8A390', // #3 — Warm Stone
  '#10B981', // #4 — Vivid Emerald
  '#F59E0B', // #5 — Bright Marigold
  '#EF4444', // #6 — Coral Red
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

/**
 * Generates an authentic smooth 12-point Material 3 Expressive scalloped burst SVG path.
 */
function buildScallopedBurstPath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 12
): string {
  const total = points * 2;
  const coords: Array<[number, number]> = [];
  for (let i = 0; i < total; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    coords.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
  }
  let d = '';
  for (let i = 0; i < total; i++) {
    const p0 = coords[(i - 1 + total) % total];
    const p1 = coords[i];
    const p2 = coords[(i + 1) % total];
    const mid1x = (p0[0] + p1[0]) / 2;
    const mid1y = (p0[1] + p1[1]) / 2;
    const mid2x = (p1[0] + p2[0]) / 2;
    const mid2y = (p1[1] + p2[1]) / 2;
    if (i === 0) {
      d += `M ${mid1x.toFixed(2)} ${mid1y.toFixed(2)} `;
    }
    d += `Q ${p1[0].toFixed(2)} ${p1[1].toFixed(2)} ${mid2x.toFixed(2)} ${mid2y.toFixed(2)} `;
  }
  return d + 'Z';
}

const SCALLOP_OUTER_PATH = buildScallopedBurstPath(82, 82, 76, 65, 12);
const SCALLOP_INNER_PATH = buildScallopedBurstPath(82, 82, 68, 59, 12);

/** M3 Expressive 12-Point Scalloped Burst Hero Badge */
const ScallopedHeroBurst: React.FC<{
  leaderName: string;
  probability: number;
  animKey: string;
}> = ({ leaderName, probability, animKey }) => {
  const shortName = leaderName.length > 18 ? leaderName.slice(0, 16) + '…' : leaderName;

  return (
    <div className="relative flex h-[150px] w-[150px] shrink-0 items-center justify-center">
      <svg
        key={animKey}
        viewBox="0 0 164 164"
        className="m3e-burst-animate h-full w-full drop-shadow-[0_6px_14px_rgba(201,106,0,0.22)]"
        role="img"
        aria-label={`${leaderName} ${probability.toFixed(1)}% Forecast Probability`}
      >
        <defs>
          <linearGradient id="m3eBurstGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="55%" stopColor="#F5B841" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
        </defs>
        <path d={SCALLOP_OUTER_PATH} fill="url(#m3eBurstGrad)" />
        <path
          d={SCALLOP_INNER_PATH}
          fill="none"
          stroke="rgba(255,255,255,0.42)"
          strokeWidth="1.5"
        />
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
        <span className="max-w-[110px] truncate text-[11.5px] font-bold text-[#4A2400]">
          {shortName}
        </span>
        <span className="m3e-hero-numeral mt-0.5 text-[32px] leading-none text-[#2B1400]">
          {probability.toFixed(1)}%
        </span>
        <span className="mt-1 text-[9.5px] font-semibold text-[#5C3100]/90">
          Forecast Probability
        </span>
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
  const leaderSwarmPct = activeWinProbs[leader.id] ?? 0;
  const runnerUpSwarmPct = runnerUp ? activeWinProbs[runnerUp.id] ?? 0 : 0;

  // Split bar segments normalized cleanly to 100%
  const splitSegments = useMemo(() => {
    const raw = sortedNominees.map((nom, idx) => ({
      nom,
      color: M3E_NOMINEE_PALETTE[idx] ?? '#94A3B8',
      pct: activeWinProbs[nom.id] ?? 0,
    }));
    const sum = raw.reduce((a, s) => a + s.pct, 0) || 100;
    return raw.map((s) => ({
      ...s,
      widthPct: (s.pct / sum) * 100,
    }));
  }, [sortedNominees, activeWinProbs]);

  const leaderWidthPct = splitSegments[0]?.widthPct ?? 50;

  // Trajectory across Rounds 1 -> 4 for top 2 contenders
  const trajectoryData = useMemo(() => {
    const topIds = [leader.id, runnerUp?.id].filter(Boolean) as string[];
    const rounds = replay.rounds.map((r, idx) => {
      const shares = r.categoryShares[categoryId];
      const vals: Record<string, number> = {};
      for (const id of topIds) {
        const shareVal = shares[id] ?? 0;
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
    return { rounds };
  }, [replay.rounds, categoryId, leader.id, runnerUp?.id, activeWinProbs, roundIndex]);

  // SVG Chart Geometry
  const chartW = 760;
  const chartH = 160;
  const padL = 46;
  const padR = 64;
  const padT = 18;
  const padB = 24;
  const plotLeftInset = 22;
  const plotW = chartW - padL - padR - plotLeftInset;
  const plotH = chartH - padT - padB;

  const maxDataVal = useMemo(() => {
    let m = 60;
    for (const r of trajectoryData.rounds) {
      for (const v of Object.values(r.vals)) m = Math.max(m, v);
    }
    m = Math.max(m, leader.kalshi, runnerUp?.kalshi ?? 0);
    return Math.min(100, Math.ceil((m + 10) / 10) * 10);
  }, [trajectoryData, leader.kalshi, runnerUp?.kalshi]);

  const xForIdx = (idx: number) =>
    padL + plotLeftInset + (idx / Math.max(1, trajectoryData.rounds.length - 1)) * plotW;
  const yForVal = (val: number) =>
    padT + plotH - (Math.max(0, Math.min(maxDataVal, val)) / maxDataVal) * plotH;

  const yTicks = useMemo(() => {
    const step = maxDataVal <= 60 ? 20 : 20;
    const arr: number[] = [];
    for (let v = 0; v <= maxDataVal; v += step) arr.push(v);
    return arr;
  }, [maxDataVal]);

  const makePath = (nomId: string) =>
    trajectoryData.rounds
      .map(
        (r, i) =>
          `${i === 0 ? 'M' : 'L'} ${xForIdx(i).toFixed(1)} ${yForVal(r.vals[nomId] ?? 0).toFixed(1)}`
      )
      .join(' ');

  const leaderAreaPath = useMemo(() => {
    const line = makePath(leader.id);
    const lastX = xForIdx(trajectoryData.rounds.length - 1).toFixed(1);
    const firstX = xForIdx(0).toFixed(1);
    const baseY = (padT + plotH).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  }, [trajectoryData, leader.id, maxDataVal]);

  // Build wavy SVG polyline path for M3E wavy-linear-indicator under leader segment
  const wavyPathD = useMemo(() => {
    const parts: string[] = ['M 0 5'];
    for (let x = 0; x <= 320; x += 16) {
      parts.push(`Q ${x + 4} 1, ${x + 8} 5 T ${x + 16} 5`);
    }
    return parts.join(' ');
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3.5">
      {/* CARD 1: M3 EXPRESSIVE HERO MOMENT CARD */}
      <section className="m3e-hero-card shrink-0 px-5 py-3.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-editorial text-[20px] font-extrabold leading-tight text-[#1E1B16]">
              {category.name.replace('–', '—')}
            </h1>
            <p className="mt-0.5 text-[12px] text-[#61584D]">
              84th Golden Globes · Swarm Consensus vs Market Pricing · Round{' '}
              {currentRound.roundNumber} of {replay.rounds.length}
              {newsShock !== 'NONE' && activeShockMeta && (
                <span className="ml-2 rounded-full bg-[#FFE0B2] px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-[#4A2400]">
                  ⚡ {activeShockMeta.shortLabel}
                </span>
              )}
            </p>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#10B981] px-3 py-1 font-mono-tabular text-[10.5px] font-bold tracking-wider text-white shadow-xs">
            <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
            LIVE FORECAST
          </span>
        </div>

        <div className="mt-2.5 flex items-center gap-5">
          {/* Left: 12-Point M3E Scalloped Burst Hero Badge */}
          <ScallopedHeroBurst
            leaderName={leader.name}
            probability={leaderSwarmPct}
            animKey={`${categoryId}-${leader.id}-${roundIndex}`}
          />

          {/* Right: Election-Desk Probability Split Bar + Wavy Linear Progress Accent */}
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-bold text-[#1E1B16]">
              Election-Desk Probability Split
            </div>

            {/* Soft Tonal Pill Legend */}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {splitSegments.map(({ nom, color, pct }) => (
                <div
                  key={nom.id}
                  className="flex items-center gap-1.5 rounded-full bg-white/80 border border-[#E6DCCD]/70 px-2 py-0.5 text-[10.5px]"
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span className="font-semibold text-[#1E1B16]">{nom.name}</span>
                  <span className="font-mono-tabular font-semibold text-[#61584D]">
                    {pct.toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>

            {/* Chunky Rounded-2xl Segmented Probability Bar */}
            <div className="mt-2.5 flex h-12 w-full overflow-hidden rounded-2xl bg-[#EFE4D4] shadow-inner">
              {splitSegments
                .filter((s) => s.widthPct > 0.3)
                .map(({ nom, color, pct, widthPct }, idx) => (
                  <div
                    key={nom.id}
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: color,
                      transition: 'width 520ms var(--md-sys-motion-spring-fast)',
                    }}
                    title={`${nom.name}: ${pct.toFixed(1)}%`}
                    className={`flex h-full flex-col justify-center overflow-hidden border-r border-white/30 px-3 last:border-r-0 ${
                      idx === 2 ? 'text-[#1E1B16]' : 'text-white'
                    }`}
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

            {/* M3 Expressive Wavy Linear Indicator under leader segment */}
            <div className="mt-1.5 h-[10px] w-full overflow-hidden">
              <div
                className="h-full overflow-hidden"
                style={{
                  width: `${Math.min(100, Math.max(12, leaderWidthPct))}%`,
                  transition: 'width 520ms var(--md-sys-motion-spring-fast)',
                }}
              >
                <svg
                  className="h-[10px] w-[320px] min-w-full"
                  viewBox="0 0 320 10"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d={wavyPathD}
                    fill="none"
                    stroke="#C96A00"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="m3e-wavy-path"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CARD 2: PROBABILITY TRAJECTORY · KALSHI MARKET BENCHMARK OVERLAP */}
      <section className="m3e-card shrink-0 px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[13.5px] font-bold text-[#1E1B16]">
            Probability Trajectory · Kalshi Market Benchmark Overlap
          </h2>

          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
            <span className="flex items-center gap-1 rounded-full bg-[#FFF5E4] px-2.5 py-0.5 font-semibold text-[#4A2400]">
              <span className="h-2 w-2 rounded-full bg-[#C96A00]" />
              {leader.name} (Swarm) <strong className="font-mono-tabular">{leaderSwarmPct.toFixed(1)}%</strong>
            </span>
            <span className="flex items-center gap-1 rounded-full bg-[#F4ECE0] px-2 py-0.5 text-[#61584D]">
              <span className="inline-block w-3 border-t border-dashed border-[#C96A00]" />
              Kalshi Ref ({leader.kalshi}%)
            </span>
            {runnerUp && (
              <>
                <span className="flex items-center gap-1 rounded-full bg-[#E5DEFF]/70 px-2.5 py-0.5 font-semibold text-[#1F1168]">
                  <span className="h-2 w-2 rounded-full bg-[#3B28A8]" />
                  {runnerUp.name} (Swarm){' '}
                  <strong className="font-mono-tabular">{runnerUpSwarmPct.toFixed(1)}%</strong>
                </span>
                <span className="flex items-center gap-1 rounded-full bg-[#F4ECE0] px-2 py-0.5 text-[#61584D]">
                  <span className="inline-block w-3 border-t border-dashed border-[#3B28A8]" />
                  Kalshi Ref ({runnerUp.kalshi}%)
                </span>
              </>
            )}
          </div>
        </div>

        <div className="mt-1.5 w-full">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="h-[156px] w-full select-none"
            role="img"
            aria-label="Probability trajectory across Rounds 1 to 4 with Kalshi benchmarks"
          >
            <defs>
              <linearGradient id="m3eAreaAmber" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#C96A00" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#C96A00" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines & Y axis */}
            {yTicks.map((val) => {
              const y = yForVal(val);
              return (
                <g key={val}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={chartW - padR}
                    y2={y}
                    stroke="#EFE4D4"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="#8A7E70"
                    fontSize="10"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                  >
                    {val}%
                  </text>
                </g>
              );
            })}

            {/* Horizontal dashed Kalshi Market Ref lines */}
            <line
              x1={padL}
              y1={yForVal(leader.kalshi)}
              x2={chartW - padR}
              y2={yForVal(leader.kalshi)}
              stroke="#C96A00"
              strokeWidth="1.2"
              strokeDasharray="4 4"
              opacity="0.6"
            />
            {runnerUp && (
              <line
                x1={padL}
                y1={yForVal(runnerUp.kalshi)}
                x2={chartW - padR}
                y2={yForVal(runnerUp.kalshi)}
                stroke="#3B28A8"
                strokeWidth="1.2"
                strokeDasharray="4 4"
                opacity="0.55"
              />
            )}

            {/* Leader translucent area fill */}
            <path d={leaderAreaPath} fill="url(#m3eAreaAmber)" />

            {/* Runner-up curve */}
            {runnerUp && (
              <path d={makePath(runnerUp.id)} fill="none" stroke="#3B28A8" strokeWidth="2.4" />
            )}

            {/* Leader curve */}
            <path d={makePath(leader.id)} fill="none" stroke="#C96A00" strokeWidth="2.6" />

            {/* Interactive Round points & X labels (crossing-aware non-overlapping labels) */}
            {trajectoryData.rounds.map((r, i) => {
              const cx = xForIdx(i);
              const isCur = i === roundIndex;
              const v1 = r.vals[leader.id] ?? 0;
              const v2 = runnerUp ? r.vals[runnerUp.id] ?? 0 : 0;
              const y1 = yForVal(v1);
              const y2 = runnerUp ? yForVal(v2) : 0;
              const v1IsHigher = !runnerUp || v1 >= v2;
              const labelY1 = v1IsHigher
                ? Math.max(padT + 8, y1 - 9)
                : Math.min(padT + plotH - 2, y1 + 15);
              const labelY2 = v1IsHigher
                ? Math.min(padT + plotH - 2, y2 + 15)
                : Math.max(padT + 8, y2 - 9);
              return (
                <g key={r.roundNumber} onClick={() => onRoundChange(i)} className="cursor-pointer">
                  <rect x={cx - 44} y={padT} width={88} height={plotH + padB} fill="transparent" />
                  {runnerUp && (
                    <>
                      <circle
                        cx={cx}
                        cy={y2}
                        r={isCur ? 5 : 3.8}
                        fill="#3B28A8"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      {i < trajectoryData.rounds.length - 1 && (
                        <text
                          x={cx}
                          y={labelY2}
                          textAnchor="middle"
                          fill="#3B28A8"
                          fontSize="9.5"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, ui-monospace, monospace"
                        >
                          {v2.toFixed(0)}%
                        </text>
                      )}
                    </>
                  )}
                  <circle
                    cx={cx}
                    cy={y1}
                    r={isCur ? 5.5 : 4}
                    fill="#C96A00"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  {i < trajectoryData.rounds.length - 1 && (
                    <text
                      x={cx}
                      y={labelY1}
                      textAnchor="middle"
                      fill="#C96A00"
                      fontSize="9.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                    >
                      {v1.toFixed(0)}%
                    </text>
                  )}
                  <text
                    x={cx}
                    y={chartH - 5}
                    textAnchor="middle"
                    fill={isCur ? '#1E1B16' : '#8A7E70'}
                    fontSize="10.5"
                    fontWeight={isCur ? '700' : '500'}
                  >
                    {r.label}
                  </text>
                </g>
              );
            })}

            {/* Right-hand M3E Pill End-Cap Value Tags (anti-collision >= 22px) */}
            {(() => {
              const lastRound = trajectoryData.rounds[trajectoryData.rounds.length - 1];
              let y1 = yForVal(lastRound.vals[leader.id] ?? 0);
              let y2 = runnerUp ? yForVal(lastRound.vals[runnerUp.id] ?? 0) : 0;
              if (runnerUp && Math.abs(y1 - y2) < 22) {
                const mid = (y1 + y2) / 2;
                if (y1 <= y2) {
                  y1 = Math.max(padT + 10, mid - 11.5);
                  y2 = Math.min(padT + plotH - 6, mid + 11.5);
                } else {
                  y2 = Math.max(padT + 10, mid - 11.5);
                  y1 = Math.min(padT + plotH - 6, mid + 11.5);
                }
              }
              return (
                <>
                  <g transform={`translate(${chartW - padR + 8}, ${y1 - 9})`}>
                    <rect width="48" height="18" rx="9" fill="#C96A00" />
                    <text
                      x="24"
                      y="12.5"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                    >
                      {leaderSwarmPct.toFixed(1)}%
                    </text>
                  </g>
                  {runnerUp && (
                    <g transform={`translate(${chartW - padR + 8}, ${y2 - 9})`}>
                      <rect width="48" height="18" rx="9" fill="#3B28A8" />
                      <text
                        x="24"
                        y="12.5"
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="10"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, ui-monospace, monospace"
                      >
                        {runnerUpSwarmPct.toFixed(1)}%
                      </text>
                    </g>
                  )}
                </>
              );
            })()}
          </svg>
        </div>
      </section>

      {/* CARD 3: ELECTION RESULTS & MARKET PRICING MATRIX */}
      <section className="m3e-card flex min-h-0 flex-1 flex-col overflow-hidden px-5 py-3">
        <div className="mb-1.5 flex items-baseline justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-[13.5px] font-bold text-[#1E1B16]">
              Election Results & Market Pricing Matrix
            </h2>
            <p className="text-[11px] text-[#61584D]">
              N=200 Voters · {scenarioId === 'baseline-consensus' && newsShock === 'NONE' ? 'N=100 Monte Carlo Lock' : 'Live Scenario Rollout'} · Kalshi Vol {category.kalshiVolume}
            </p>
          </div>
          <span className="rounded-full bg-[#F4ECE0] px-2.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#61584D]">
            Pre-Jan 2 KPMG Lock
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid grid-cols-[1fr_84px_84px_100px_112px] items-center rounded-xl bg-[#F4ECE0]/85 px-3 py-1.5 font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#61584D]">
            <span>Nominee</span>
            <span className="text-right">Swarm %</span>
            <span className="text-right">Kalshi %</span>
            <span className="text-right">Polymarket %</span>
            <span className="text-right">Edge (vs Kalshi)</span>
          </div>

          <div className="mt-1 space-y-0.5">
            {sortedNominees.map((nom, idx) => {
              const swarmPct = activeWinProbs[nom.id] ?? 0;
              const edge = Number((swarmPct - nom.kalshi).toFixed(1));
              const dotColor = M3E_NOMINEE_PALETTE[idx] ?? '#94A3B8';
              const isPos = edge >= 0;

              return (
                <div
                  key={nom.id}
                  title={`${nom.precursors} — ${nom.winPath}`}
                  className={`grid grid-cols-[1fr_84px_84px_100px_112px] items-center rounded-xl px-3 py-1.5 transition ${
                    idx === 0
                      ? 'bg-[#FFF5E4]/85 hover:bg-[#FFE0B2]/50'
                      : 'hover:bg-[#F4ECE0]/60'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span className="truncate text-[12.5px] font-bold text-[#1E1B16]">
                      {nom.name}
                    </span>
                    {nom.film !== nom.name && (
                      <span className="hidden xl:inline truncate text-[11px] text-[#61584D]">
                        · {nom.film}
                      </span>
                    )}
                  </div>
                  <div className="text-right font-mono-tabular text-[12.5px] font-extrabold text-[#1E1B16]">
                    {swarmPct.toFixed(1)}%
                  </div>
                  <div className="text-right font-mono-tabular text-[12px] text-[#61584D]">
                    {nom.kalshi.toFixed(1)}%
                  </div>
                  <div className="text-right font-mono-tabular text-[12px] text-[#61584D]">
                    {nom.polymarket != null ? `${nom.polymarket.toFixed(1)}%` : '—'}
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-block min-w-[60px] rounded-full px-2.5 py-0.5 text-center font-mono-tabular text-[10.5px] font-bold text-white ${
                        isPos ? 'bg-[#15803D]' : 'bg-[#DC2626]'
                      }`}
                    >
                      {isPos ? '+' : ''}
                      {edge.toFixed(1)}pp
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
