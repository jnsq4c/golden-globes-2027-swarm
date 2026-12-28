import React, { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import { getCategory } from '../data/globes2027';
import { NEWS_SHOCK_OPTIONS } from '../sim/engine';
import type {
  CategoryId,
  NewsShockId,
  ReplaySeed,
  ScenarioId,
  SweepBenchmark,
} from '../sim/types';
import { ROUND_EXPLAINER_ITEMS, RoundsExplainerPopover } from './RoundsExplainerPopover';

/**
 * Black-Tie Golden Globes Dark Gala Nominee Palette
 * #1 Burnished Gold, #2 Velvet Red-Carpet Burgundy, #3-#6 Muted Jewel Tones
 */
export const M3E_NOMINEE_PALETTE = [
  '#E5B94E', // #1 Frontrunner — Burnished Gold
  '#7F1D2E', // #2 Challenger — Velvet Burgundy
  '#8C7263', // #3 — Muted Bronze-Taupe
  '#2E8B6E', // #4 — Deep Gala Emerald
  '#C97A34', // #5 — Warm Copper Amber
  '#D46A5E', // #6 — Terracotta Coral
];

/** Brighter legend/chart dot color for #2 challenger on obsidian surfaces */
const CHALLENGER_ROSE = '#D9465F';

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

const SCALLOP_OUTER_PATH = buildScallopedBurstPath(82, 82, 76, 66, 12);
const SCALLOP_INNER_PATH = buildScallopedBurstPath(82, 82, 68, 60, 12);
const MINI_SCALLOP_PATH = buildScallopedBurstPath(8, 8, 7.2, 5.7, 12);

/** M3 Expressive Metallic Gold 12-Point Scalloped Burst Hero Seal */
const ScallopedHeroBurst: React.FC<{
  leaderName: string;
  probability: number;
  animKey: string;
}> = ({ leaderName, probability, animKey }) => {
  const shortName = leaderName.length > 18 ? leaderName.slice(0, 16) + '…' : leaderName;

  return (
    <div className="relative flex h-[152px] w-[152px] shrink-0 items-center justify-center">
      {/* Subtle warm radial spotlight halo behind scalloped seal */}
      <div
        className="pointer-events-none absolute inset-1 rounded-full opacity-55 blur-xl"
        style={{
          background:
            'radial-gradient(circle, rgba(246,216,122,0.42) 0%, rgba(198,146,40,0.12) 55%, transparent 75%)',
        }}
      />
      <svg
        key={animKey}
        viewBox="0 0 164 164"
        className="m3e-burst-animate relative h-full w-full drop-shadow-[0_8px_22px_rgba(229,185,78,0.26)]"
        role="img"
        aria-label={`${leaderName} ${probability.toFixed(1)}% Forecast Probability`}
      >
        <defs>
          <radialGradient id="m3eGalaSealGrad" cx="38%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#FFF4C8" />
            <stop offset="34%" stopColor="#F6D87A" />
            <stop offset="72%" stopColor="#DCA93A" />
            <stop offset="100%" stopColor="#B8801C" />
          </radialGradient>
          <linearGradient id="m3eGalaSealRim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF7D9" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#E5B94E" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#7A520D" stopOpacity="0.65" />
          </linearGradient>
        </defs>
        <path
          d={SCALLOP_OUTER_PATH}
          fill="url(#m3eGalaSealGrad)"
          stroke="url(#m3eGalaSealRim)"
          strokeWidth="1.2"
        />
        <path
          d={SCALLOP_INNER_PATH}
          fill="none"
          stroke="rgba(255, 248, 220, 0.45)"
          strokeWidth="1.2"
        />
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
        <span className="max-w-[112px] truncate text-[12px] font-bold tracking-[-0.01em] text-[#281B07]">
          {shortName}
        </span>
        <span className="font-hero-numeral mt-0.5 text-[36px] leading-none text-[#1A140B]">
          {probability.toFixed(1)}%
        </span>
        <span className="mt-1.5 text-[9.5px] font-semibold tracking-[0.02em] text-[#261906]">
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
  const [roundsHelpOpen, setRoundsHelpOpen] = useState(false);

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
      barColor: M3E_NOMINEE_PALETTE[idx] ?? '#6B6258',
      dotColor: idx === 1 ? CHALLENGER_ROSE : M3E_NOMINEE_PALETTE[idx] ?? '#6B6258',
      pct: activeWinProbs[nom.id] ?? 0,
    }));
    const sum = raw.reduce((a, s) => a + s.pct, 0) || 100;
    return raw.map((s) => ({
      ...s,
      widthPct: (s.pct / sum) * 100,
    }));
  }, [sortedNominees, activeWinProbs]);

  const visibleSplitSegments = useMemo(
    () => splitSegments.filter((s) => s.widthPct > 0.3),
    [splitSegments]
  );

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
      const shortPhase =
        r.phaseName === 'KPMG Ballot Lock' ? 'Ballot Lock' : r.phaseName;
      const meta = ROUND_EXPLAINER_ITEMS[idx];
      return {
        roundNumber: r.roundNumber,
        label: `R${r.roundNumber} · ${shortPhase}`,
        tooltip: `R${r.roundNumber} — ${r.phaseName} (${r.dateLabel}): ${meta?.summary ?? r.headline}`,
        vals,
      };
    });
    return { rounds };
  }, [replay.rounds, categoryId, leader.id, runnerUp?.id, activeWinProbs]);

  // SVG Chart Geometry (matched to 62% column aspect ratio for crisp edge-to-edge fit)
  const chartW = 1080;
  const chartH = 162;
  const padL = 46;
  const padR = 68;
  const padT = 18;
  const padB = 24;
  const plotLeftInset = 24;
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
    const step = maxDataVal <= 60 ? 10 : 20;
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

  const runnerUpAreaPath = useMemo(() => {
    if (!runnerUp) return '';
    const line = makePath(runnerUp.id);
    const lastX = xForIdx(trajectoryData.rounds.length - 1).toFixed(1);
    const firstX = xForIdx(0).toFixed(1);
    const baseY = (padT + plotH).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  }, [trajectoryData, runnerUp?.id, maxDataVal]);

  // Smooth Material 3 Expressive wavy SVG path for glowing champagne-gold progress indicator
  const wavyPathD = useMemo(() => {
    const parts: string[] = ['M 0 6'];
    for (let x = 0; x <= 640; x += 28) {
      parts.push(`Q ${x + 7} 1.5, ${x + 14} 6 T ${x + 28} 6`);
    }
    return parts.join(' ');
  }, []);

  const kalshiY1 = yForVal(leader.kalshi);
  const kalshiY2 = runnerUp ? yForVal(runnerUp.kalshi) : -100;
  const showSecondKalshiLabel = Boolean(runnerUp && Math.abs(kalshiY1 - kalshiY2) > 16);

  return (
    <div className="flex flex-1 flex-col gap-3.5">
      {/* CARD 1: HERO MOMENT CARD (Active Race Headline, Scalloped Metallic Seal & Probability Split) */}
      <section className="m3e-gala-hero-card shrink-0 px-6 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-editorial text-[26px] font-semibold leading-tight text-[#F5EFE6]">
              {category.name.replace('–', '—')}
            </h1>
            <p className="mt-0.5 text-[12px] text-[#B8AA98]">
              84th Golden Globes · Swarm Consensus vs Market Pricing · Round{' '}
              <span className="font-mono-tabular text-[#E5D5BE]">
                {currentRound.roundNumber} of {replay.rounds.length}
              </span>{' '}
              <span className="text-[#D6C5AE]">· {currentRound.phaseName}</span>
              {newsShock !== 'NONE' && activeShockMeta && (
                <span className="m3e-shock-pulse ml-2.5 inline-flex items-center gap-1 rounded-full border border-[#E5B94E]/45 bg-[#4A121C] px-2.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#FFF2C2]">
                  ⚡ {activeShockMeta.shortLabel}
                </span>
              )}
            </p>
          </div>

          <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#10B981]/35 bg-[#10B981]/12 px-3 py-1 font-eyebrow text-[10px] font-semibold text-[#34D399] shadow-[0_0_16px_rgba(16,185,129,0.14)]">
            <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981] animate-pulse" />
            LIVE FORECAST
          </span>
        </div>

        <div className="mt-3 flex items-center gap-6">
          {/* Left: 12-Point Metallic Gold Scalloped Seal */}
          <ScallopedHeroBurst
            leaderName={leader.name}
            probability={leaderSwarmPct}
            animKey={`${categoryId}-${leader.id}-${roundIndex}-${newsShock}`}
          />

          {/* Right: Election-Desk Probability Split Bar + Glowing Wavy Gold Indicator */}
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold tracking-[-0.01em] text-[#F5EFE6]">
              Election-Desk Probability Split
            </div>

            {/* Dark Espresso Tonal Pill Legend */}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {splitSegments.map(({ nom, dotColor, pct }) => (
                <div
                  key={nom.id}
                  className="flex items-center gap-1.5 rounded-full border border-[rgba(212,175,55,0.14)] bg-[#211B16] px-2.5 py-0.5 text-[11px]"
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                  <span className="font-medium text-[#E8DED0]">{nom.name}</span>
                  <span className="font-mono-tabular font-semibold text-[#F5EFE6]">
                    {pct.toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>

            {/* Chunky Rounded-2xl Segmented Election-Desk Bar */}
            <div className="mt-2.5 flex h-[50px] w-full overflow-hidden rounded-2xl border border-[rgba(212,175,55,0.22)] bg-[#211B16] shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)]">
              {visibleSplitSegments.map(({ nom, barColor, pct, widthPct }, idx) => {
                const isFirst = idx === 0;
                const isSecond = idx === 1;
                const alignRight = visibleSplitSegments.length === 2 && idx === 1;
                const bgStyle = isFirst
                  ? 'linear-gradient(90deg, #D1A032 0%, #E5B94E 58%, #F2CF73 100%)'
                  : isSecond
                  ? 'linear-gradient(90deg, #681625 0%, #831E31 100%)'
                  : barColor;

                return (
                  <div
                    key={nom.id}
                    style={{
                      width: `${widthPct}%`,
                      background: bgStyle,
                      transition: 'width 540ms var(--md-sys-motion-spring-fast)',
                    }}
                    title={`${nom.name}: ${pct.toFixed(1)}%`}
                    className={`flex h-full flex-col justify-center overflow-hidden border-r border-[#120F0C]/55 px-3.5 last:border-r-0 ${
                      alignRight ? 'items-end text-right' : 'items-start text-left'
                    } ${isFirst ? 'text-[#1A140B]' : 'text-[#F5EFE6]'}`}
                  >
                    {widthPct >= 17 ? (
                      <>
                        <span className="max-w-full truncate text-[11.5px] font-semibold leading-tight opacity-95">
                          {nom.name}
                        </span>
                        <span className="font-mono-tabular text-[15px] font-bold leading-tight">
                          {pct.toFixed(1)}%
                        </span>
                      </>
                    ) : widthPct >= 6 ? (
                      <span className="mx-auto font-mono-tabular text-[11px] font-bold">
                        {pct.toFixed(0)}%
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {/* M3 Expressive Glowing Champagne-Gold Wavy SVG Progress Indicator */}
            <div className="relative mt-2 h-[14px] w-full flex items-center">
              {/* Background muted burgundy-bronze wavy track */}
              <svg
                className="absolute inset-0 h-[12px] w-full"
                viewBox="0 0 640 12"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d={wavyPathD}
                  fill="none"
                  stroke="rgba(127, 29, 46, 0.55)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>

              {/* Glowing champagne-gold active wave spanning leaderWidthPct */}
              <div
                className="relative h-[12px] overflow-hidden"
                style={{
                  width: `${Math.min(100, Math.max(8, leaderWidthPct))}%`,
                  transition: 'width 540ms var(--md-sys-motion-spring-fast)',
                }}
              >
                <svg
                  className="h-[12px] w-[640px] min-w-full"
                  viewBox="0 0 640 12"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <defs>
                    <filter id="galaWaveGlow" x="-10%" y="-80%" width="120%" height="260%">
                      <feGaussianBlur stdDeviation="1.6" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>
                  <path
                    d={wavyPathD}
                    fill="none"
                    stroke="#E5B94E"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    filter="url(#galaWaveGlow)"
                    className="m3e-wavy-path"
                  />
                </svg>
              </div>

              {/* Luminous Champagne-Gold Marker Orb at split boundary */}
              <div
                className="pointer-events-none absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFF2C2] shadow-[0_0_10px_#E5B94E,0_0_4px_#FFF2C2]"
                style={{
                  left: `${Math.min(99, Math.max(4, leaderWidthPct))}%`,
                  transition: 'left 540ms var(--md-sys-motion-spring-fast)',
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* CARD 2: PROBABILITY TRAJECTORY · KALSHI MARKET BENCHMARK OVERLAP */}
      <section className="m3e-gala-card shrink-0 px-6 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#F5EFE6]">
              Probability Trajectory · Kalshi Market Benchmark Overlap
            </h2>
            <div className="relative">
              <button
                id="trajectory-rounds-trigger"
                type="button"
                onClick={() => setRoundsHelpOpen((open) => !open)}
                aria-expanded={roundsHelpOpen}
                aria-haspopup="dialog"
                title="Rounds 1–3 blend single-run ballot momentum (65%) with Monte Carlo win probability (35%), converging to full Monte Carlo win probability at Round 4. Click for full R1–R4 timeline."
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono-tabular text-[10px] font-semibold transition cursor-pointer whitespace-nowrap ${
                  roundsHelpOpen
                    ? 'border-[#E5B94E]/55 bg-[#2A2014] text-[#FFF2C2]'
                    : 'border-[rgba(212,175,55,0.22)] bg-[#211B16] text-[#C8B9A3] hover:border-[#E5B94E]/45 hover:text-[#FFF2C2]'
                }`}
              >
                <Info className="h-2.5 w-2.5 text-[#E5B94E]" />
                <span>What are R1–R4?</span>
              </button>

              <RoundsExplainerPopover
                isOpen={roundsHelpOpen}
                onClose={() => setRoundsHelpOpen(false)}
                currentRoundIndex={roundIndex}
                rounds={replay.rounds}
                onSelectRound={onRoundChange}
                variant="desktop-left"
                triggerSelector="#trajectory-rounds-trigger"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
            <span className="flex items-center gap-1.5 rounded-full border border-[rgba(229,185,78,0.28)] bg-[#211B16] px-2.5 py-0.5 text-[#F5EFE6]">
              <span className="h-2 w-2 rounded-full bg-[#E5B94E]" />
              <span>{leader.name} (Swarm)</span>
              <strong className="font-mono-tabular text-[#F6D87A]">
                {leaderSwarmPct.toFixed(1)}%
              </strong>
            </span>
            <span className="flex items-center gap-1.5 rounded-full border border-[rgba(212,175,55,0.14)] bg-[#211B16] px-2.5 py-0.5 text-[#B8AA98]">
              <span className="inline-block w-3 border-t border-dashed border-[#E5B94E]/80" />
              <span className="font-mono-tabular">Kalshi Ref ({leader.kalshi.toFixed(1)}%)</span>
            </span>
            {runnerUp && (
              <>
                <span className="flex items-center gap-1.5 rounded-full border border-[rgba(217,70,95,0.28)] bg-[#211B16] px-2.5 py-0.5 text-[#F5EFE6]">
                  <span className="h-2 w-2 rounded-full bg-[#D9465F]" />
                  <span>{runnerUp.name} (Swarm)</span>
                  <strong className="font-mono-tabular text-[#F47286]">
                    {runnerUpSwarmPct.toFixed(1)}%
                  </strong>
                </span>
                <span className="hidden xl:flex items-center gap-1.5 rounded-full border border-[rgba(212,175,55,0.14)] bg-[#211B16] px-2.5 py-0.5 text-[#B8AA98]">
                  <span className="inline-block w-3 border-t border-dashed border-[#D9465F]/80" />
                  <span className="font-mono-tabular">
                    Kalshi Ref ({runnerUp.kalshi.toFixed(1)}%)
                  </span>
                </span>
              </>
            )}
          </div>
        </div>

        <div className="mt-1.5 w-full">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="h-[158px] w-full select-none"
            role="img"
            aria-label="Probability trajectory across Rounds 1 to 4 with Kalshi benchmarks"
          >
            <defs>
              <linearGradient id="galaAreaGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E5B94E" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#E5B94E" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="galaAreaRose" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D9465F" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#D9465F" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal warm-obsidian gridlines & Y axis */}
            {yTicks.map((val) => {
              const y = yForVal(val);
              return (
                <g key={val}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={chartW - padR}
                    y2={y}
                    stroke="rgba(212, 175, 55, 0.09)"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="#8C7E6E"
                    fontSize="10"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {val}%
                  </text>
                </g>
              );
            })}

            {/* Vertical faint round guide lines */}
            {trajectoryData.rounds.map((r, i) => (
              <line
                key={`v-${r.roundNumber}`}
                x1={xForIdx(i)}
                y1={padT}
                x2={xForIdx(i)}
                y2={padT + plotH}
                stroke={
                  i === roundIndex
                    ? 'rgba(229, 185, 78, 0.16)'
                    : 'rgba(212, 175, 55, 0.04)'
                }
                strokeWidth="1"
              />
            ))}

            {/* Horizontal dashed Kalshi Market Reference lines */}
            <line
              x1={padL}
              y1={kalshiY1}
              x2={chartW - padR}
              y2={kalshiY1}
              stroke="#E5B94E"
              strokeWidth="1.1"
              strokeDasharray="4 4"
              opacity="0.45"
            />
            {runnerUp && (
              <line
                x1={padL}
                y1={kalshiY2}
                x2={chartW - padR}
                y2={kalshiY2}
                stroke="#D9465F"
                strokeWidth="1.1"
                strokeDasharray="4 4"
                opacity="0.42"
              />
            )}

            {/* Curve-aware non-overlapping Kalshi Reference Labels */}
            {(() => {
              const labelX = xForIdx(1.5);
              const r1 = trajectoryData.rounds[1];
              const r2 = trajectoryData.rounds[2];
              const midCurveY1 =
                r1 && r2
                  ? (yForVal(r1.vals[leader.id] ?? 0) + yForVal(r2.vals[leader.id] ?? 0)) / 2
                  : yForVal(leaderSwarmPct);
              const midCurveY2 =
                runnerUp && r1 && r2
                  ? (yForVal(r1.vals[runnerUp.id] ?? 0) + yForVal(r2.vals[runnerUp.id] ?? 0)) / 2
                  : -999;

              const topMostCurveY = runnerUp ? Math.min(midCurveY1, midCurveY2) : midCurveY1;
              const bottomMostCurveY = runnerUp ? Math.max(midCurveY1, midCurveY2) : midCurveY1;

              const avoidCurves = (baseY: number, preferAbove: boolean) => {
                const candidate = preferAbove ? baseY - 6 : baseY + 11;
                const hitsC1 = Math.abs(candidate - midCurveY1) < 13;
                const hitsC2 = runnerUp ? Math.abs(candidate - midCurveY2) < 13 : false;
                if (!hitsC1 && !hitsC2) {
                  return Math.max(padT + 9, Math.min(padT + plotH - 4, candidate));
                }
                const safeAbove = Math.max(padT + 9, Math.min(baseY, topMostCurveY) - 10);
                if (
                  Math.abs(safeAbove - midCurveY1) >= 12 &&
                  (!runnerUp || Math.abs(safeAbove - midCurveY2) >= 12)
                ) {
                  return safeAbove;
                }
                return Math.min(padT + plotH - 4, Math.max(baseY, bottomMostCurveY) + 14);
              };

              const k1IsHigher = !runnerUp || !showSecondKalshiLabel || kalshiY1 <= kalshiY2;
              const yLabel1 = avoidCurves(kalshiY1, k1IsHigher);
              let yLabel2 = runnerUp ? avoidCurves(kalshiY2, !k1IsHigher) : -100;
              if (runnerUp && showSecondKalshiLabel && Math.abs(yLabel1 - yLabel2) < 14) {
                yLabel2 = Math.min(padT + plotH - 4, yLabel1 + 15);
              }

              return (
                <>
                  <text
                    x={labelX}
                    y={yLabel1}
                    textAnchor="middle"
                    fill="#D4BD88"
                    stroke="#191511"
                    strokeWidth="4"
                    paintOrder="stroke"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                    opacity="0.92"
                  >
                    Kalshi Market Reference: {leader.kalshi.toFixed(1)}%
                  </text>
                  {runnerUp && showSecondKalshiLabel && Math.abs(yLabel2 - midCurveY1) >= 10 && Math.abs(yLabel2 - midCurveY2) >= 10 && (
                    <text
                      x={labelX}
                      y={yLabel2}
                      textAnchor="middle"
                      fill="#D998A3"
                      stroke="#191511"
                      strokeWidth="4"
                      paintOrder="stroke"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                      opacity="0.92"
                    >
                      Kalshi Market Reference: {runnerUp.kalshi.toFixed(1)}%
                    </text>
                  )}
                </>
              );
            })()}

            {/* Soft translucent area fills */}
            {runnerUp && <path d={runnerUpAreaPath} fill="url(#galaAreaRose)" />}
            <path d={leaderAreaPath} fill="url(#galaAreaGold)" />

            {/* Runner-up velvet-rose curve */}
            {runnerUp && (
              <path
                d={makePath(runnerUp.id)}
                fill="none"
                stroke="#D9465F"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            )}

            {/* Leader luminous champagne-gold curve */}
            <path
              d={makePath(leader.id)}
              fill="none"
              stroke="#E5B94E"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />

            {/* Interactive Round points & X labels (crossing-aware non-overlapping labels + keyboard accessible) */}
            {trajectoryData.rounds.map((r, i) => {
              const cx = xForIdx(i);
              const isCur = i === roundIndex;
              const v1 = r.vals[leader.id] ?? 0;
              const v2 = runnerUp ? r.vals[runnerUp.id] ?? 0 : 0;
              const y1 = yForVal(v1);
              const y2 = runnerUp ? yForVal(v2) : 0;
              const v1IsHigher = !runnerUp || v1 >= v2;
              const labelY1 = v1IsHigher
                ? Math.max(padT + 9, y1 - 9)
                : Math.min(padT + plotH - 3, y1 + 15);
              const labelY2 = v1IsHigher
                ? Math.min(padT + plotH - 3, y2 + 15)
                : Math.max(padT + 9, y2 - 9);

              return (
                <g
                  key={r.roundNumber}
                  role="button"
                  tabIndex={0}
                  aria-label={`Jump to Round ${r.roundNumber}: ${leader.name} ${v1.toFixed(0)}%${runnerUp ? `, ${runnerUp.name} ${v2.toFixed(0)}%` : ''}`}
                  aria-pressed={isCur}
                  onClick={() => onRoundChange(i)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onRoundChange(i);
                    }
                  }}
                  className="cursor-pointer"
                >
                  <title>{r.tooltip}</title>
                  <rect x={cx - 48} y={padT} width={96} height={plotH + padB} fill="transparent" />
                  {runnerUp && (
                    <>
                      {isCur && (
                        <circle cx={cx} cy={y2} r={8.5} fill="#D9465F" opacity="0.22" />
                      )}
                      <circle
                        cx={cx}
                        cy={y2}
                        r={isCur ? 4.8 : 3.5}
                        fill="#D9465F"
                        stroke="#191511"
                        strokeWidth="1.8"
                      />
                      {i < trajectoryData.rounds.length - 1 && (
                        <text
                          x={cx}
                          y={labelY2}
                          textAnchor="middle"
                          fill="#F47286"
                          fontSize="9.5"
                          fontWeight="600"
                          fontFamily="JetBrains Mono, ui-monospace, monospace"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {v2.toFixed(0)}%
                        </text>
                      )}
                    </>
                  )}
                  {isCur && (
                    <circle cx={cx} cy={y1} r={9} fill="#E5B94E" opacity="0.24" />
                  )}
                  <circle
                    cx={cx}
                    cy={y1}
                    r={isCur ? 5.2 : 3.8}
                    fill="#F6D87A"
                    stroke="#191511"
                    strokeWidth="1.8"
                  />
                  {i < trajectoryData.rounds.length - 1 && (
                    <text
                      x={cx}
                      y={labelY1}
                      textAnchor="middle"
                      fill="#F6D87A"
                      fontSize="9.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {v1.toFixed(0)}%
                    </text>
                  )}
                  <text
                    x={cx}
                    y={chartH - 5}
                    textAnchor="middle"
                    fill={isCur ? '#F5EFE6' : '#8C7E6E'}
                    fontSize="10.5"
                    fontWeight={isCur ? '700' : '500'}
                  >
                    {r.label}
                  </text>
                </g>
              );
            })}

            {/* Right-edge crisp JetBrains Mono value callouts (anti-collision >= 18px) */}
            {(() => {
              const lastRound = trajectoryData.rounds[trajectoryData.rounds.length - 1];
              let y1 = yForVal(lastRound.vals[leader.id] ?? 0);
              let y2 = runnerUp ? yForVal(lastRound.vals[runnerUp.id] ?? 0) : 0;
              if (runnerUp && Math.abs(y1 - y2) < 19) {
                const mid = (y1 + y2) / 2;
                if (y1 <= y2) {
                  y1 = Math.max(padT + 9, mid - 10);
                  y2 = Math.min(padT + plotH - 4, mid + 10);
                } else {
                  y2 = Math.max(padT + 9, mid - 10);
                  y1 = Math.min(padT + plotH - 4, mid + 10);
                }
              }
              return (
                <>
                  <text
                    x={chartW - padR + 8}
                    y={y1 + 4}
                    textAnchor="start"
                    fill="#F6D87A"
                    fontSize="12"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {leaderSwarmPct.toFixed(1)}%
                  </text>
                  {runnerUp && (
                    <text
                      x={chartW - padR + 8}
                      y={y2 + 4}
                      textAnchor="start"
                      fill="#F47286"
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {runnerUpSwarmPct.toFixed(1)}%
                    </text>
                  )}
                </>
              );
            })()}
          </svg>
        </div>
      </section>

      {/* CARD 3: ELECTION RESULTS & MARKET PRICING MATRIX */}
      <section className="m3e-gala-card flex min-h-[344px] flex-1 flex-col px-6 py-4">
        <div className="mb-2.5 flex items-baseline justify-between gap-2 shrink-0">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#F5EFE6] whitespace-nowrap tabular-nums">
              Election Results &amp; Market Pricing Matrix · N={replay.voterCount || 200} Voters
            </h2>
            <span className="hidden xl:inline truncate text-[11px] text-[#9E8F7D] tabular-nums">
              {scenarioId === 'baseline-consensus' && newsShock === 'NONE'
                ? 'N=100 Monte Carlo Lock'
                : newsShock !== 'NONE'
                ? 'N=140 Shock Rollout'
                : 'N=200 Scenario Rollout'}{' '}
              · Kalshi Vol {category.kalshiVolume}
            </span>
          </div>
          <span className="shrink-0 rounded-full border border-[rgba(212,175,55,0.20)] bg-[#211B16] px-2.5 py-0.5 font-mono-tabular text-[10px] font-medium text-[#C8B9A3]">
            Pre-Jan 2 KPMG Lock
          </span>
        </div>

        <div className="max-h-[420px] flex-1 overflow-y-auto pr-0.5">
          {/* Elevated Table Header */}
          <div className="grid grid-cols-[1fr_92px_92px_108px_124px] items-center rounded-xl bg-[#211B16] px-3.5 py-2 font-eyebrow text-[10px] font-semibold text-[#9E8F7D]">
            <span>Nominee</span>
            <span className="text-right">Swarm %</span>
            <span className="text-right">Kalshi %</span>
            <span className="text-right">Polymarket %</span>
            <span className="text-right">Edge (vs Kalshi)</span>
          </div>

          <div className="mt-1 divide-y divide-[rgba(212,175,55,0.08)]">
            {sortedNominees.map((nom, idx) => {
              const swarmPct = activeWinProbs[nom.id] ?? 0;
              const edge = Number((swarmPct - nom.kalshi).toFixed(1));
              const dotColor = idx === 1 ? CHALLENGER_ROSE : M3E_NOMINEE_PALETTE[idx] ?? '#8C7E6E';
              const isPos = edge >= 0;

              return (
                <div
                  key={nom.id}
                  title={`${nom.precursors} — ${nom.winPath}`}
                  className={`grid grid-cols-[1fr_92px_92px_108px_124px] items-center rounded-xl px-3.5 py-2 transition ${
                    idx === 0
                      ? 'bg-[#241D14]/65 hover:bg-[#2C241D]'
                      : 'hover:bg-[#2C241D]/75'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {idx === 0 ? (
                      <svg
                        viewBox="0 0 16 16"
                        className="h-4 w-4 shrink-0 drop-shadow-[0_0_5px_rgba(229,185,78,0.45)]"
                        aria-hidden="true"
                      >
                        <defs>
                          <radialGradient id="miniSealGold" cx="40%" cy="35%" r="65%">
                            <stop offset="0%" stopColor="#FFF2C2" />
                            <stop offset="65%" stopColor="#E5B94E" />
                            <stop offset="100%" stopColor="#B88420" />
                          </radialGradient>
                        </defs>
                        <path d={MINI_SCALLOP_PATH} fill="url(#miniSealGold)" />
                      </svg>
                    ) : (
                      <span
                        className="ml-0.5 h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: dotColor }}
                      />
                    )}
                    <span
                      className={`truncate text-[13px] ${
                        idx === 0
                          ? 'font-bold text-[#FFF7E2]'
                          : 'font-semibold text-[#F5EFE6]'
                      }`}
                    >
                      {nom.name}
                    </span>
                    {nom.film !== nom.name && (
                      <span className="hidden xl:inline truncate text-[11px] text-[#9E8F7D]">
                        · {nom.film}
                      </span>
                    )}
                  </div>

                  <div
                    className={`text-right font-mono-tabular text-[13px] font-bold ${
                      idx === 0 ? 'text-[#F6D87A]' : 'text-[#E5B94E]'
                    }`}
                  >
                    {swarmPct.toFixed(1)}%
                  </div>

                  <div className="text-right font-mono-tabular text-[12.5px] text-[#D8CBB8]">
                    {nom.kalshi.toFixed(1)}%
                  </div>

                  <div className="text-right font-mono-tabular text-[12.5px] text-[#B8AA98]">
                    {nom.polymarket != null ? `${nom.polymarket.toFixed(1)}%` : '—'}
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-block min-w-[66px] rounded-full border px-2.5 py-0.5 text-center font-mono-tabular text-[11px] font-semibold ${
                        isPos
                          ? 'border-[#10B981]/30 bg-[rgba(16,185,129,0.16)] text-[#10B981]'
                          : 'border-[#F87171]/30 bg-[rgba(239,68,68,0.16)] text-[#F87171]'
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
