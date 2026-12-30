import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Info, ShieldCheck } from 'lucide-react';
import { getCategory } from '../data/globes2027';
import { NEWS_SHOCK_OPTIONS } from '../sim/engine';
import type {
  CategoryId,
  NewsShockId,
  ReplaySeed,
  ScenarioId,
  SweepBenchmark,
} from '../sim/types';
import { InfoTooltip } from './InfoTooltip';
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

export interface MainDeskColumnProps {
  replay: ReplaySeed;
  sweepV12: SweepBenchmark | null;
  categoryId: CategoryId;
  scenarioId: ScenarioId;
  roundIndex: number;
  onRoundChange: (idx: number) => void;
  newsShock: NewsShockId;
  mode?: 'replay' | 'live';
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
  trialCount: number;
  animKey: string;
}> = ({ leaderName, probability, trialCount, animKey }) => {
  const shortName = leaderName.length > 18 ? leaderName.slice(0, 16) + '…' : leaderName;

  return (
    <div
      title={`${leaderName} — ${probability.toFixed(1)}% Final Win Odds (N=${trialCount} Monte Carlo runs)`}
      className="relative flex h-[156px] w-[156px] shrink-0 items-center justify-center"
    >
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
        aria-label={`${leaderName} ${probability.toFixed(1)}% Final Win Odds across ${trialCount} Monte Carlo runs`}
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
        <span
          title={leaderName}
          className="max-w-[112px] truncate text-[12px] font-bold tracking-[-0.01em] text-[#281B07]"
        >
          {shortName}
        </span>
        <span className="font-hero-numeral mt-0.5 text-[34px] leading-none text-[#1A140B] tabular-nums">
          {probability.toFixed(1)}%
        </span>
        <span className="mt-1 text-[11px] font-semibold leading-tight tracking-[0.01em] text-[#261906]">
          Final Win Odds
        </span>
        <span className="font-mono-tabular text-[11px] font-bold leading-tight text-[#3A280B]">
          (N={trialCount})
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
  mode = 'replay',
}) => {
  const category = getCategory(categoryId);
  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];
  const activeShockMeta = NEWS_SHOCK_OPTIONS.find((s) => s.id === newsShock);
  const [roundsHelpOpen, setRoundsHelpOpen] = useState(false);
  const [expandedNomineeId, setExpandedNomineeId] = useState<string | null>(null);
  const [hoveredRoundIdx, setHoveredRoundIdx] = useState<number | null>(null);

  const chartWrapRef = useRef<HTMLDivElement | null>(null);
  const [chartW, setChartW] = useState(760);

  useEffect(() => {
    setExpandedNomineeId(null);
  }, [categoryId]);

  useEffect(() => {
    const el = chartWrapRef.current;
    if (!el) return;
    const updateWidth = () => {
      const next = Math.max(460, Math.floor(el.getBoundingClientRect().width));
      setChartW((prev) => (Math.abs(prev - next) >= 2 ? next : prev));
    };
    updateWidth();
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const next = Math.max(460, Math.floor(entry.contentRect.width));
        setChartW((prev) => (Math.abs(prev - next) >= 2 ? next : prev));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const voterCount = replay.voterCount || 200;
  const trialCount =
    replay.winProbTrials ??
    (newsShock !== 'NONE'
      ? 140
      : scenarioId === 'baseline-consensus' && mode === 'replay'
      ? 100
      : 200);

  // Gate pre-baked sweepV12 override strictly on Replay mode so Live API runs render live probabilities
  const activeWinProbs = useMemo(() => {
    if (
      mode === 'replay' &&
      scenarioId === 'baseline-consensus' &&
      newsShock === 'NONE' &&
      sweepV12?.categories?.[categoryId]
    ) {
      return sweepV12.categories[categoryId].winPct;
    }
    return replay.scenarioWinProbs[categoryId];
  }, [mode, scenarioId, newsShock, sweepV12, categoryId, replay]);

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
        phaseName: r.phaseName,
        dateLabel: r.dateLabel,
        headline: r.headline,
        summary: meta?.summary ?? r.headline,
        label: `R${r.roundNumber} · ${shortPhase}`,
        compactLabel: `R${r.roundNumber} · ${shortPhase.split(' ')[0]}`,
        vals,
      };
    });
    return { rounds };
  }, [replay.rounds, categoryId, leader.id, runnerUp?.id, activeWinProbs]);

  // 1:1 CSS Pixel SVG Chart Geometry via ResizeObserver (generous 224px editorial height)
  const chartH = 224;
  const padL = 44;
  const padR = 64;
  const padT = 20;
  const padB = 30;
  const plotLeftInset = 20;
  const plotW = Math.max(240, chartW - padL - padR - plotLeftInset);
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
  }, [trajectoryData, leader.id, maxDataVal, chartW]);

  const runnerUpAreaPath = useMemo(() => {
    if (!runnerUp) return '';
    const line = makePath(runnerUp.id);
    const lastX = xForIdx(trajectoryData.rounds.length - 1).toFixed(1);
    const firstX = xForIdx(0).toFixed(1);
    const baseY = (padT + plotH).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  }, [trajectoryData, runnerUp?.id, maxDataVal, chartW]);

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
  const hoveredRound = hoveredRoundIdx !== null ? trajectoryData.rounds[hoveredRoundIdx] : null;
  const useCompactRoundLabels = chartW < 580;

  // Dynamic editorial explanations grounded in live numbers & nominee dossiers
  const leadMargin = Number((leaderSwarmPct - runnerUpSwarmPct).toFixed(1));
  const scenarioDisplayNames: Record<ScenarioId, string> = {
    'baseline-consensus': 'Baseline Consensus',
    'heavy-precursor-momentum': 'Critics Surge',
    'international-bloc-split': 'International Split',
    'star-power-fyc-surge': 'FYC Star Blitz',
  };
  const scenarioDisplayName = scenarioDisplayNames[scenarioId] ?? 'Baseline Consensus';
  const r1Vals = trajectoryData.rounds[0]?.vals ?? {};
  const r4Vals = trajectoryData.rounds[trajectoryData.rounds.length - 1]?.vals ?? {};
  const r1Leader = r1Vals[leader.id] ?? leaderSwarmPct;
  const r4Leader = r4Vals[leader.id] ?? leaderSwarmPct;
  const leaderShift = Number((r4Leader - r1Leader).toFixed(1));
  const r1Runner = runnerUp ? r1Vals[runnerUp.id] ?? runnerUpSwarmPct : 0;
  const r4Runner = runnerUp ? r4Vals[runnerUp.id] ?? runnerUpSwarmPct : 0;

  const biggestEdgeInfo = useMemo(() => {
    let bestNom = sortedNominees[0];
    let bestEdge = 0;
    for (const nom of sortedNominees) {
      const edge = Number(((activeWinProbs[nom.id] ?? 0) - nom.kalshi).toFixed(1));
      if (Math.abs(edge) > Math.abs(bestEdge)) {
        bestEdge = edge;
        bestNom = nom;
      }
    }
    return { nom: bestNom, edge: bestEdge };
  }, [sortedNominees, activeWinProbs]);

  const ensureSentence = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return '';
    return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
  };

  const raceTightnessText =
    leaderSwarmPct >= 85
      ? 'a commanding lock'
      : leaderSwarmPct >= 60
      ? 'a clear frontrunner lead'
      : 'a tight, contested race';

  return (
    <div className="flex flex-1 flex-col gap-6">
      {/* CHAPTER 01: HERO MOMENT CARD & GOLDEN ENVELOPE ODDS SPLIT */}
      <section
        id="section-envelope-split"
        className="m3e-gala-hero-card scroll-mt-28 shrink-0 px-6 py-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
              01 · The Envelope Call
            </div>
            <h1 className="font-editorial mt-0.5 text-[28px] font-semibold leading-tight text-[#F5EFE6]">
              {category.name.replace('–', '—')}
            </h1>
            <p className="mt-1 text-[12px] text-[#B8AA98]">
              84th Golden Globes · Swarm Consensus vs Market Pricing · Round{' '}
              <span className="font-mono-tabular text-[#E5D5BE]">
                {currentRound.roundNumber} of {replay.rounds.length}
              </span>{' '}
              <span className="text-[#D6C5AE]">· {currentRound.phaseName}</span>
              {newsShock !== 'NONE' && activeShockMeta && (
                <span className="m3e-shock-pulse ml-2 inline-flex items-center gap-1 rounded-full border border-[#E5B94E]/45 bg-[#4A121C] px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#FFF2C2]">
                  ⚡ {activeShockMeta.shortLabel}
                </span>
              )}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#B8AA98]">
              <InfoTooltip
                title="Zero-Leak Market Firewall"
                content="Zero-Leak Firewall: AI voters never see Kalshi or Polymarket odds — market prices are overlaid strictly for external comparison."
                side="bottom"
                align="left"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5B94E]/28 bg-[#211B16] px-2.5 py-0.5 text-[11px] font-semibold text-[#E5D5BE] hover:border-[#E5B94E]/50 hover:text-[#FFF2C2]"
              >
                <ShieldCheck className="h-3 w-3 shrink-0 text-[#E5B94E]" aria-hidden="true" />
                <span>Zero-Leak Market Firewall</span>
                <Info className="h-3 w-3 shrink-0 text-[#E5B94E]/80" aria-hidden="true" />
              </InfoTooltip>
              <span className="text-[#9E8F7D]">
                AI voters never see Kalshi or Polymarket odds — market prices are overlaid strictly
                for comparison.
              </span>
            </div>
          </div>

          {mode === 'live' ? (
            <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#10B981]/35 bg-[#10B981]/12 px-3 py-1 font-eyebrow text-[11px] font-semibold text-[#34D399] shadow-[0_0_16px_rgba(16,185,129,0.14)]">
              <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981] animate-pulse" />
              LIVE GEMINI RUN
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#E5B94E]/40 bg-[#2A2014] px-3 py-1 font-eyebrow text-[11px] font-semibold text-[#F5DF9F] shadow-[0_0_14px_rgba(229,185,78,0.12)]">
              <span className="h-2 w-2 rounded-full bg-[#E5B94E]" />
              PRE-CEREMONY LOCK · REPLAY
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row">
          {/* Left: 12-Point Metallic Gold Scalloped Seal */}
          <ScallopedHeroBurst
            leaderName={leader.name}
            probability={leaderSwarmPct}
            trialCount={trialCount}
            animKey={`${categoryId}-${leader.id}-${scenarioId}-${newsShock}-${mode}`}
          />

          {/* Right: Golden Envelope Odds Split Bar + Glowing Wavy Gold Indicator */}
          <div className="min-w-0 w-full flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[14px] font-semibold tracking-[-0.01em] text-[#F5EFE6]">
                Golden Envelope Odds Split
              </div>
              <InfoTooltip
                title="Golden Envelope Win Share"
                content="The segmented bar and glowing wavy champagne line below mark each nominee's share of simulated Golden Globe wins across all Monte Carlo runs (not playback progress)."
                label="Win Share Indicator"
                side="top"
                align="right"
                className="text-[11px] text-[#9E8F7D]"
              />
            </div>

            {/* Dark Espresso Tonal Pill Legend */}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {splitSegments.map(({ nom, dotColor, pct }) => (
                <div
                  key={nom.id}
                  className="flex items-center gap-1.5 rounded-full border border-[rgba(212,175,55,0.16)] bg-[#211B16] px-2.5 py-0.5 text-[11px]"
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

            {/* Chunky Rounded-xl Segmented Golden Envelope Odds Split Bar */}
            <div className="mt-2.5 flex h-12 w-full overflow-hidden rounded-xl border border-[rgba(212,175,55,0.24)] bg-[#211B16] shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)]">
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
                    className={`flex h-full flex-col justify-center overflow-hidden border-r border-[#120F0C]/55 px-3 last:border-r-0 ${
                      alignRight ? 'items-end text-right' : 'items-start text-left'
                    } ${isFirst ? 'text-[#1A140B]' : 'text-[#F5EFE6]'}`}
                  >
                    {widthPct >= 17 ? (
                      <>
                        <span className="max-w-full truncate text-[12px] font-semibold leading-tight opacity-95">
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
            <div
              role="img"
              aria-label={`Frontrunner ${leader.name} holds ${leaderSwarmPct.toFixed(1)}% of total Monte Carlo win probability`}
              className="relative mt-2 flex h-[14px] w-full items-center"
            >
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

        {/* Educational Narrative Box: What This Represents & Why We Got There */}
        <div className="mt-4 rounded-xl border border-[rgba(218,179,98,0.16)] border-l-2 border-l-[#E5B94E]/75 bg-[#1D1813]/90 px-4 py-3 text-[13px] leading-relaxed text-[#D4C8B8]">
          <p className="max-w-[92ch]">
            <strong className="font-semibold text-[#F5EFE6]">
              What this shows &amp; why we got here:
            </strong>{' '}
            The gold seal and <span className="text-[#F5DF9F]">Golden Envelope Odds Split</span>{' '}
            summarize how often each nominee wins across{' '}
            <span className="font-mono-tabular text-[#F5EFE6]">N={trialCount}</span> independent
            simulated <span className="font-mono-tabular text-[#F5EFE6]">{voterCount}</span>-voter
            ballots—not a single poll, but the full distribution of plausible awards-night outcomes.
            Under <span className="text-[#F5EFE6]">{scenarioDisplayName}</span>
            {newsShock !== 'NONE' && activeShockMeta ? (
              <>
                {' '}
                with the hypothetical{' '}
                <span className="text-[#FFF2C2]">{activeShockMeta.shortLabel}</span> shock active
              </>
            ) : null}
            , <strong className="text-[#F6D87A]">{leader.name}</strong> holds {raceTightnessText}{' '}
            at{' '}
            <span className="font-mono-tabular font-semibold text-[#F6D87A]">
              {leaderSwarmPct.toFixed(1)}%
            </span>
            {runnerUp ? (
              <>
                {' '}
                —{' '}
                <span className="font-mono-tabular text-[#F5EFE6]">
                  {leadMargin.toFixed(1)} points
                </span>{' '}
                ahead of <span className="text-[#F5EFE6]">{runnerUp.name}</span> (
                <span className="font-mono-tabular">{runnerUpSwarmPct.toFixed(1)}%</span>)
              </>
            ) : null}
            . {ensureSentence(leader.winPath)}
            {leader.precursors ? (
              <>
                {' '}
                Key pre-cutoff credentials:{' '}
                <span className="text-[#E8DED0]">{ensureSentence(leader.precursors)}</span>
              </>
            ) : null}
          </p>
        </div>
      </section>

      {/* CHAPTER 02: PROBABILITY TRAJECTORY VS. KALSHI */}
      <section
        id="section-trajectory"
        className="m3e-gala-card scroll-mt-28 shrink-0 px-6 py-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
              02 · Four Rounds of Deliberation
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[#F5EFE6]">
                Probability Trajectory vs. Kalshi
              </h2>
              <div className="relative">
                <button
                  id="trajectory-rounds-trigger"
                  type="button"
                  onClick={() => setRoundsHelpOpen((open) => !open)}
                  aria-expanded={roundsHelpOpen}
                  aria-haspopup="dialog"
                  title="Rounds 1–3 blend single-run ballot momentum (65%) with Monte Carlo win probability (35%), converging to full Monte Carlo win probability at Round 4. Click for full R1–R4 timeline."
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    roundsHelpOpen
                      ? 'border-[#E5B94E]/55 bg-[#2A2014] text-[#FFF2C2]'
                      : 'border-[rgba(212,175,55,0.24)] bg-[#211B16] text-[#C8B9A3] hover:border-[#E5B94E]/45 hover:text-[#FFF2C2]'
                  }`}
                >
                  <Info className="h-3 w-3 text-[#E5B94E]" />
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
          </div>

          <p className="text-[11px] text-[#9E8F7D]">
            Click any round dot (R1–R4) to inspect that milestone · Dashed lines = firewalled
            pre-lock Kalshi quotes.
          </p>
        </div>

        {/* Educational Narrative Box for Trajectory Graph */}
        <div className="mt-3 rounded-xl border border-[rgba(218,179,98,0.16)] border-l-2 border-l-[#E5B94E]/75 bg-[#1D1813]/90 px-4 py-3 text-[13px] leading-relaxed text-[#D4C8B8]">
          <p className="max-w-[92ch]">
            <strong className="font-semibold text-[#F5EFE6]">
              Reading the timeline:
            </strong>{' '}
            The solid lines track how our top two contenders evolved across four real Golden Globes
            voting milestones—from early December screeners (R1) to KPMG&rsquo;s Jan 2 final ballot
            lock (R4), sealed 24 hours before Critics Choice so later winners cannot leak in.
            Through R3 each point blends live screening-room ballot momentum (65%) with full Monte
            Carlo win odds (35%) before settling on pure win probability at R4, while the dashed
            horizontal lines show Kalshi&rsquo;s pre-lock market benchmark for external comparison.
            Across this arc, <strong className="text-[#F6D87A]">{leader.name}</strong> moved from{' '}
            <span className="font-mono-tabular text-[#F5EFE6]">{r1Leader.toFixed(1)}%</span> in R1
            to{' '}
            <span className="font-mono-tabular font-semibold text-[#F6D87A]">
              {r4Leader.toFixed(1)}%
            </span>{' '}
            at lock (
            <span className="font-mono-tabular">
              {leaderShift >= 0 ? `+${leaderShift.toFixed(1)}` : leaderShift.toFixed(1)}pp
            </span>
            )
            {runnerUp ? (
              <>
                , while <span className="text-[#F5EFE6]">{runnerUp.name}</span> shifted from{' '}
                <span className="font-mono-tabular">{r1Runner.toFixed(1)}%</span> to{' '}
                <span className="font-mono-tabular">{r4Runner.toFixed(1)}%</span>
              </>
            ) : null}
            . In the currently selected round (R{currentRound.roundNumber} ·{' '}
            {currentRound.phaseName}): <span className="text-[#E8DED0]">{currentRound.headline}</span>
          </p>
        </div>

        {/* Dedicated Clean Legend Sub-Row (Both Leader & Runner-Up Kalshi Visible on All Desktop Widths) */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="flex items-center gap-1.5 rounded-full border border-[rgba(229,185,78,0.28)] bg-[#211B16] px-2.5 py-0.5 text-[#F5EFE6]">
            <span className="h-2 w-2 rounded-full bg-[#E5B94E]" />
            <span>{leader.name} (Swarm)</span>
            <strong className="font-mono-tabular text-[#F6D87A]">
              {leaderSwarmPct.toFixed(1)}%
            </strong>
          </span>
          <span className="flex items-center gap-1.5 rounded-full border border-[rgba(212,175,55,0.16)] bg-[#211B16] px-2.5 py-0.5 text-[#B8AA98]">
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
              <span className="flex items-center gap-1.5 rounded-full border border-[rgba(212,175,55,0.16)] bg-[#211B16] px-2.5 py-0.5 text-[#B8AA98]">
                <span className="inline-block w-3 border-t border-dashed border-[#D9465F]/80" />
                <span className="font-mono-tabular">
                  Kalshi Ref ({runnerUp.kalshi.toFixed(1)}%)
                </span>
              </span>
            </>
          )}
        </div>

        {/* 1:1 CSS Pixel Responsive SVG Container + Interactive Hover/Focus Tooltip Card */}
        <div ref={chartWrapRef} className="relative mt-3 w-full">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            width={chartW}
            height={chartH}
            className="block h-[224px] w-full select-none"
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
                    y={y + 4}
                    textAnchor="end"
                    fill="#9E8F7D"
                    fontSize="11"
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
                    ? 'rgba(229, 185, 78, 0.22)'
                    : hoveredRoundIdx === i
                    ? 'rgba(229, 185, 78, 0.14)'
                    : 'rgba(212, 175, 55, 0.05)'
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
              strokeWidth="1.2"
              strokeDasharray="4 4"
              opacity="0.50"
            />
            {runnerUp && (
              <line
                x1={padL}
                y1={kalshiY2}
                x2={chartW - padR}
                y2={kalshiY2}
                stroke="#D9465F"
                strokeWidth="1.2"
                strokeDasharray="4 4"
                opacity="0.48"
              />
            )}

            {/* Curve-and-dot-aware de-collided Kalshi Reference Labels (placed cleanly in mid-segment slots) */}
            {(() => {
              const sampleCurveY = (nomId: string, t: number) => {
                const lastIdx = trajectoryData.rounds.length - 1;
                const clampedT = Math.max(0, Math.min(lastIdx, t));
                const i0 = Math.floor(clampedT);
                const i1 = Math.min(lastIdx, i0 + 1);
                const frac = clampedT - i0;
                const v0 = trajectoryData.rounds[i0]?.vals[nomId] ?? 0;
                const v1 = trajectoryData.rounds[i1]?.vals[nomId] ?? v0;
                return yForVal(v0 + (v1 - v0) * frac);
              };

              // Gather all round dots + point-value label centers as obstacles
              const pointObstacles: Array<{ x: number; y: number }> = [];
              trajectoryData.rounds.forEach((r, i) => {
                const cx = xForIdx(i);
                const v1 = r.vals[leader.id] ?? 0;
                const v2 = runnerUp ? r.vals[runnerUp.id] ?? 0 : 0;
                const py1 = yForVal(v1);
                const py2 = runnerUp ? yForVal(v2) : 0;
                pointObstacles.push({ x: cx, y: py1 });
                if (runnerUp) pointObstacles.push({ x: cx, y: py2 });
                if (i < trajectoryData.rounds.length - 1) {
                  const v1IsHigher = !runnerUp || v1 >= v2;
                  const ly1 = v1IsHigher
                    ? Math.max(padT + 11, py1 - 10)
                    : Math.min(padT + plotH - 4, py1 + 17);
                  pointObstacles.push({ x: cx, y: ly1 - 4 });
                  if (runnerUp) {
                    const ly2 = v1IsHigher
                      ? Math.min(padT + plotH - 4, py2 + 17)
                      : Math.max(padT + 11, py2 - 10);
                    pointObstacles.push({ x: cx, y: ly2 - 4 });
                  }
                }
              });

              const halfLabelW = 58; // ~116px wide text at 11px JetBrains Mono
              const slots = [0.5, 1.5, 2.5];

              const pickBestPlacement = (
                lineY: number,
                otherLineY: number | null,
                avoidPos: { x: number; y: number } | null
              ) => {
                let best = { x: xForIdx(1.5), y: Math.max(padT + 11, lineY - 6), score: -1e9 };
                for (const t of slots) {
                  const cx = xForIdx(t);
                  for (const side of ['above', 'below'] as const) {
                    const rawY = side === 'above' ? lineY - 6 : lineY + 13;
                    if (rawY < padT + 11 || rawY > padT + plotH - 4) continue;
                    const textCenterY = rawY - 4;

                    // Clearance from both curves across the horizontal span of the label
                    let minClearance = 999;
                    for (const dt of [-0.28, -0.14, 0, 0.14, 0.28]) {
                      const cy1 = sampleCurveY(leader.id, t + dt);
                      minClearance = Math.min(minClearance, Math.abs(textCenterY - cy1));
                      if (runnerUp) {
                        const cy2 = sampleCurveY(runnerUp.id, t + dt);
                        minClearance = Math.min(minClearance, Math.abs(textCenterY - cy2));
                      }
                    }

                    // Clearance from the other dashed Kalshi line
                    if (otherLineY !== null) {
                      minClearance = Math.min(minClearance, Math.abs(textCenterY - otherLineY));
                    }

                    // Clearance from any nearby round dot or point label
                    for (const obs of pointObstacles) {
                      if (Math.abs(obs.x - cx) < halfLabelW + 14) {
                        minClearance = Math.min(minClearance, Math.abs(textCenterY - obs.y));
                      }
                    }

                    // Strictly avoid overlapping the sibling Kalshi label
                    if (avoidPos && Math.abs(avoidPos.x - cx) < halfLabelW * 2 + 12) {
                      const dy = Math.abs(avoidPos.y - rawY);
                      if (dy < 18) {
                        minClearance -= 200;
                      }
                    }

                    // Mild preference for above the line and keeping labels nicely spaced horizontally
                    const bonus =
                      (side === 'above' ? 1.5 : 0) +
                      (avoidPos && Math.abs(avoidPos.x - cx) >= halfLabelW * 2 ? 3 : 0);
                    const score = minClearance + bonus;
                    if (score > best.score) {
                      best = { x: cx, y: rawY, score };
                    }
                  }
                }
                return best;
              };

              const pos1 = pickBestPlacement(kalshiY1, runnerUp ? kalshiY2 : null, null);
              const pos2 = runnerUp ? pickBestPlacement(kalshiY2, kalshiY1, pos1) : null;

              return (
                <>
                  <text
                    x={pos1.x}
                    y={pos1.y}
                    textAnchor="middle"
                    fill="#DFC78E"
                    stroke="#191511"
                    strokeWidth="5"
                    paintOrder="stroke"
                    fontSize="11"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    Kalshi Ref: {leader.kalshi.toFixed(1)}%
                  </text>
                  {runnerUp && pos2 && (
                    <text
                      x={pos2.x}
                      y={pos2.y}
                      textAnchor="middle"
                      fill="#E49AA6"
                      stroke="#191511"
                      strokeWidth="5"
                      paintOrder="stroke"
                      fontSize="11"
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      Kalshi Ref: {runnerUp.kalshi.toFixed(1)}%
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
              const isHovered = i === hoveredRoundIdx;
              const v1 = r.vals[leader.id] ?? 0;
              const v2 = runnerUp ? r.vals[runnerUp.id] ?? 0 : 0;
              const y1 = yForVal(v1);
              const y2 = runnerUp ? yForVal(v2) : 0;
              const v1IsHigher = !runnerUp || v1 >= v2;
              const labelY1 = v1IsHigher
                ? Math.max(padT + 11, y1 - 10)
                : Math.min(padT + plotH - 4, y1 + 17);
              const labelY2 = v1IsHigher
                ? Math.min(padT + plotH - 4, y2 + 17)
                : Math.max(padT + 11, y2 - 10);

              return (
                <g
                  key={r.roundNumber}
                  role="button"
                  tabIndex={0}
                  aria-label={`Jump to Round ${r.roundNumber} (${r.phaseName}): ${leader.name} ${v1.toFixed(1)}%${runnerUp ? `, ${runnerUp.name} ${v2.toFixed(1)}%` : ''}`}
                  aria-pressed={isCur}
                  onClick={() => onRoundChange(i)}
                  onMouseEnter={() => setHoveredRoundIdx(i)}
                  onMouseLeave={() => setHoveredRoundIdx((prev) => (prev === i ? null : prev))}
                  onFocus={() => setHoveredRoundIdx(i)}
                  onBlur={() => setHoveredRoundIdx((prev) => (prev === i ? null : prev))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onRoundChange(i);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  <rect x={cx - 48} y={padT} width={96} height={plotH + padB} fill="transparent" />
                  {runnerUp && (
                    <>
                      {(isCur || isHovered) && (
                        <circle cx={cx} cy={y2} r={9} fill="#D9465F" opacity="0.24" />
                      )}
                      <circle
                        cx={cx}
                        cy={y2}
                        r={isCur || isHovered ? 5 : 3.8}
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
                          stroke="#191511"
                          strokeWidth="4"
                          paintOrder="stroke"
                          fontSize="11"
                          fontWeight="600"
                          fontFamily="JetBrains Mono, ui-monospace, monospace"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {v2.toFixed(1)}%
                        </text>
                      )}
                    </>
                  )}
                  {(isCur || isHovered) && (
                    <circle cx={cx} cy={y1} r={9.5} fill="#E5B94E" opacity="0.26" />
                  )}
                  <circle
                    cx={cx}
                    cy={y1}
                    r={isCur || isHovered ? 5.4 : 4}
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
                      stroke="#191511"
                      strokeWidth="4"
                      paintOrder="stroke"
                      fontSize="11"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {v1.toFixed(1)}%
                    </text>
                  )}
                  <text
                    x={cx}
                    y={chartH - 6}
                    textAnchor="middle"
                    fill={isCur ? '#F5EFE6' : isHovered ? '#E5D5BE' : '#9E8F7D'}
                    fontSize="12"
                    fontWeight={isCur ? '700' : '500'}
                  >
                    {useCompactRoundLabels ? r.compactLabel : r.label}
                  </text>
                </g>
              );
            })}

            {/* Right-edge crisp JetBrains Mono value callouts (anti-collision >= 19px) */}
            {(() => {
              const lastRound = trajectoryData.rounds[trajectoryData.rounds.length - 1];
              let y1 = yForVal(lastRound.vals[leader.id] ?? 0);
              let y2 = runnerUp ? yForVal(lastRound.vals[runnerUp.id] ?? 0) : 0;
              if (runnerUp && Math.abs(y1 - y2) < 19) {
                const mid = (y1 + y2) / 2;
                if (y1 <= y2) {
                  y1 = Math.max(padT + 10, mid - 10);
                  y2 = Math.min(padT + plotH - 4, mid + 10);
                } else {
                  y2 = Math.max(padT + 10, mid - 10);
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

          {/* Interactive HTML Hover/Focus Tooltip Card on R1–R4 Points */}
          {hoveredRound && hoveredRoundIdx !== null && (
            <div
              role="tooltip"
              className={`pointer-events-none absolute top-2 z-30 w-[268px] rounded-xl border border-[rgba(229,185,78,0.34)] bg-[#241E18]/98 px-3 py-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.72)] backdrop-blur-md ${
                hoveredRoundIdx === 0
                  ? 'left-12'
                  : hoveredRoundIdx === trajectoryData.rounds.length - 1
                  ? 'right-16'
                  : hoveredRoundIdx === 1
                  ? 'left-[28%]'
                  : 'right-[28%]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-[11px] font-bold text-[#F6D87A]">
                  R{hoveredRound.roundNumber} · {hoveredRound.phaseName}
                </span>
                <span className="font-mono-tabular text-[11px] text-[#9E8F7D]">
                  {hoveredRound.dateLabel}
                </span>
              </div>
              <div className="mt-1.5 space-y-1 text-[11.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-[#F5EFE6]">{leader.name}</span>
                  <span className="font-mono-tabular font-bold text-[#F6D87A]">
                    {(hoveredRound.vals[leader.id] ?? 0).toFixed(1)}%
                  </span>
                </div>
                {runnerUp && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-[#E8DED0]">{runnerUp.name}</span>
                    <span className="font-mono-tabular font-bold text-[#F47286]">
                      {(hoveredRound.vals[runnerUp.id] ?? 0).toFixed(1)}%
                    </span>
                  </div>
                )}
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-[#B8AA98]">
                {hoveredRound.summary}
              </p>
              <div className="mt-1 text-[11px] font-medium text-[#9E8F7D]">
                {hoveredRoundIdx === roundIndex
                  ? 'Currently inspecting this milestone'
                  : `Click to jump to Round ${hoveredRound.roundNumber}`}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* CHAPTER 03: ELECTION RESULTS & MARKET PRICING MATRIX */}
      <section id="section-market-matrix" className="m3e-gala-card scroll-mt-28 flex min-h-[360px] flex-1 flex-col px-6 py-5">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">03 · Full Field vs. Markets</div>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5">
              <h2 className="text-[17px] font-semibold text-[#F5EFE6] tabular-nums">Election Results &amp; Market Pricing Matrix · {voterCount} Voters</h2>
              <span className="text-[12px] text-[#9E8F7D] tabular-nums">
                {trialCount} Monte Carlo Runs · Kalshi Vol {category.kalshiVolume}
              </span>
            </div>
          </div>

          <InfoTooltip
            title="Pre-Jan 2 KPMG Ballot Lock"
            content="All voter facts, precursors, and external Kalshi/Polymarket comparison snapshots were frozen prior to KPMG's Jan 2, 2027 (5 PM PT) final ballot deadline — 24h before Critics Choice."
            side="top"
            align="right"
            className="shrink-0 rounded-full border border-[rgba(212,175,55,0.22)] bg-[#211B16] px-2.5 py-0.5 font-mono-tabular text-[11px] font-medium text-[#C8B9A3] hover:border-[#E5B94E]/45 hover:text-[#FFF2C2]"
          >
            <span>Pre-Jan 2 KPMG Lock</span>
            <Info className="h-3 w-3 shrink-0 text-[#E5B94E]" aria-hidden="true" />
          </InfoTooltip>
        </div>

        {/* Educational Narrative Box for Market Matrix */}
        <div className="mb-4 rounded-xl border border-[rgba(218,179,98,0.16)] border-l-2 border-l-[#E5B94E]/75 bg-[#1D1813]/90 px-4 py-3 text-[13px] leading-relaxed text-[#D4C8B8]">
          <p className="max-w-[92ch]">
            <strong className="font-semibold text-[#F5EFE6]">
              Comparing the swarm to the market:
            </strong>{' '}
            Every row stacks our firewalled <span className="text-[#F6D87A]">Swarm %</span> (win
            share across <span className="font-mono-tabular">N={trialCount}</span> simulated
            elections) against real-money pre-lock quotes on{' '}
            <span className="text-[#F5EFE6]">Kalshi</span> and{' '}
            <span className="text-[#F5EFE6]">Polymarket</span>, with the{' '}
            <span className="text-[#F5EFE6]">Edge</span> pill showing percentage-point divergence
            (<span className="font-mono-tabular">Swarm % − Kalshi %</span>).{' '}
            {Math.abs(biggestEdgeInfo.edge) >= 3 ? (
              <>
                Our largest disagreement here is on{' '}
                <strong className="text-[#F5EFE6]">{biggestEdgeInfo.nom.name}</strong>, where the
                swarm is{' '}
                <span
                  className={`font-mono-tabular font-semibold ${
                    biggestEdgeInfo.edge >= 0 ? 'text-[#10B981]' : 'text-[#F87171]'
                  }`}
                >
                  {biggestEdgeInfo.edge >= 0
                    ? `+${biggestEdgeInfo.edge.toFixed(1)}pp more bullish`
                    : `${biggestEdgeInfo.edge.toFixed(1)}pp more skeptical`}
                </span>{' '}
                than Kalshi ({(activeWinProbs[biggestEdgeInfo.nom.id] ?? 0).toFixed(1)}% vs.{' '}
                {biggestEdgeInfo.nom.kalshi.toFixed(1)}%)—driven by its electorate profile:{' '}
                <span className="text-[#E8DED0]">{ensureSentence(biggestEdgeInfo.nom.winPath)}</span>
              </>
            ) : (
              <>
                In this race, our synthetic electorate independently lands within{' '}
                <span className="font-mono-tabular text-[#F5EFE6]">
                  ±{Math.abs(biggestEdgeInfo.edge).toFixed(1)}pp
                </span>{' '}
                of Kalshi across every contender—confirming market consensus purely from voting-bloc
                mechanics without ever seeing market prices.
              </>
            )}{' '}
            Click any nominee row below to inspect its pre-cutoff precursors and win path.
          </p>
        </div>

        <div className="flex-1">
          {/* Elevated Table Header */}
          <div className="grid grid-cols-[minmax(140px,1fr)_76px_76px_88px_108px] xl:grid-cols-[1fr_92px_92px_108px_124px] items-center rounded-xl bg-[#211B16] px-3.5 py-2 font-eyebrow text-[11px] font-semibold text-[#B8AA98]">
            <span>Nominee</span>
            <div className="flex justify-end">
              <InfoTooltip
                title="Swarm Win Probability"
                content={`Percentage of ${trialCount} simulated ${voterCount}-voter elections won by this nominee (zero market-odds input).`}
                label="Swarm %"
                side="top"
                align="right"
              />
            </div>
            <div className="flex justify-end">
              <InfoTooltip
                title="Kalshi Implied Odds"
                content="Pre-lock implied win probability on Kalshi (CFTC-regulated prediction market), overlaid strictly for external comparison."
                label="Kalshi %"
                side="top"
                align="right"
              />
            </div>
            <div className="flex justify-end">
              <InfoTooltip
                title="Polymarket Implied Odds"
                content="Pre-lock implied win probability on Polymarket ('—' means no active pre-lock contract for this category)."
                label="Poly %"
                side="top"
                align="right"
              />
            </div>
            <div className="flex justify-end">
              <InfoTooltip
                title="Edge vs. Kalshi (pp)"
                content="Swarm % minus Kalshi % in percentage points (pp). Green (+) = Swarm more bullish than Kalshi; Red (−) = Swarm more skeptical."
                label="Edge"
                side="top"
                align="right"
              />
            </div>
          </div>

          <div className="mt-1 divide-y divide-[rgba(212,175,55,0.08)]">
            {sortedNominees.map((nom, idx) => {
              const swarmPct = activeWinProbs[nom.id] ?? 0;
              const edge = Number((swarmPct - nom.kalshi).toFixed(1));
              const dotColor = idx === 1 ? CHALLENGER_ROSE : M3E_NOMINEE_PALETTE[idx] ?? '#9E8F7D';
              const isPos = edge >= 0;
              const isExpanded = expandedNomineeId === nom.id;

              return (
                <div key={nom.id} className="rounded-xl">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedNomineeId(isExpanded ? null : nom.id)}
                    className={`grid w-full grid-cols-[minmax(140px,1fr)_76px_76px_88px_108px] xl:grid-cols-[1fr_92px_92px_108px_124px] items-center rounded-xl px-3.5 py-3 text-left transition cursor-pointer ${
                      idx === 0
                        ? 'bg-[#241D14]/65 hover:bg-[#2C241D]'
                        : 'hover:bg-[#2C241D]/75'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 pr-2">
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
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: dotColor }}
                          />
                        </span>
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
                      <ChevronDown
                        className={`ml-auto h-3.5 w-3.5 shrink-0 text-[#9E8F7D] transition-transform duration-200 ${
                          isExpanded ? 'rotate-180 text-[#E5B94E]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </div>

                    <div
                      className={`text-right font-mono-tabular text-[13px] font-bold ${
                        idx === 0 ? 'text-[#F6D87A]' : 'text-[#E5B94E]'
                      }`}
                    >
                      {swarmPct.toFixed(1)}%
                    </div>

                    <div className="text-right font-mono-tabular text-[13px] text-[#D8CBB8]">
                      {nom.kalshi.toFixed(1)}%
                    </div>

                    <div className="text-right font-mono-tabular text-[13px] text-[#B8AA98]">
                      {nom.polymarket != null ? `${nom.polymarket.toFixed(1)}%` : '—'}
                    </div>

                    <div className="text-right">
                      <span
                        className={`inline-block min-w-[68px] rounded-full border px-2.5 py-0.5 text-center font-mono-tabular text-[11px] font-semibold ${
                          isPos
                            ? 'border-[#10B981]/30 bg-[rgba(16,185,129,0.16)] text-[#10B981]'
                            : 'border-[#F87171]/30 bg-[rgba(239,68,68,0.16)] text-[#F87171]'
                        }`}
                      >
                        {isPos ? '+' : ''}
                        {edge.toFixed(1)}pp
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="mx-3 mb-2.5 mt-1 rounded-xl border border-[rgba(212,175,55,0.18)] bg-[#211B16] px-4 py-3 text-[12px] leading-relaxed text-[#D4C8B8]">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#9E8F7D]">
                        <span className="font-semibold text-[#F5DF9F]">{nom.film}</span>
                        <span>· {nom.distributor}</span>
                        <span className="font-mono-tabular">· {nom.totalNoms} Globes noms</span>
                      </div>
                      <div className="mt-2 grid grid-cols-1 gap-2 xl:grid-cols-2">
                        <div>
                          <div className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
                            Precursors
                          </div>
                          <p className="mt-0.5 text-[12px] text-[#E8DED0]">{nom.precursors}</p>
                        </div>
                        <div>
                          <div className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
                            Electorate Win Path
                          </div>
                          <p className="mt-0.5 text-[12px] text-[#E8DED0]">{nom.winPath}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
