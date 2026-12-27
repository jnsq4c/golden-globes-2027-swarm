import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  GitCompareArrows,
  LayoutGrid,
  Lock,
  Pause,
  Play,
  Radio,
  ShieldCheck,
  Sliders,
  Users,
  Vote,
  X,
  Zap,
} from 'lucide-react';
import { GLOBES_DATA, getBloc, getCategory } from '../data/globes2027';
import { NEWS_SHOCK_OPTIONS, computeClusterLayout } from '../sim/engine';
import type {
  BlocId,
  CategoryId,
  NewsShockId,
  ReplaySeed,
  ScenarioId,
  SweepBenchmark,
  SyntheticVoter,
} from '../sim/types';

type MobileTab = 'results' | 'swarm' | 'precincts' | 'diff';

const CANDIDATE_COLORS = [
  '#D97706', // #1 Frontrunner (Amber Gold)
  '#1E3A8A', // #2 Challenger (Editorial Navy)
  '#64748B', // #3 (Slate)
  '#10B981', // #4 (Emerald)
  '#EAB308', // #5 (Goldenrod)
  '#F43F5E', // #6 (Rose)
];

function getRaceCall(topPct: number) {
  if (topPct >= 85) {
    return {
      shortLabel: 'SOLID',
      projected: true,
      badgeClass: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]',
    };
  }
  if (topPct >= 60) {
    return {
      shortLabel: 'LIKELY',
      projected: false,
      badgeClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
    };
  }
  return {
    shortLabel: 'TOSS-UP',
    projected: false,
    badgeClass: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]',
  };
}

interface MobileTradingShellProps {
  replay: ReplaySeed;
  voters: SyntheticVoter[];
  sweepV10: SweepBenchmark | null;
  sweepV11: SweepBenchmark | null;
  sweepV12: SweepBenchmark | null;
  categoryId: CategoryId;
  onSelectCategory: (id: CategoryId) => void;
  scenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  roundIndex: number;
  onRoundChange: (idx: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  playbackSpeed: 0.5 | 1 | 2;
  onCycleSpeed: () => void;
  mode: 'replay' | 'live';
  isLiveLoading: boolean;
  liveError: string | null;
  onToggleMode: () => void;
  newsShock: NewsShockId;
  onNewsShockChange: (shock: NewsShockId) => void;
}

/** Light-mode dot-grid animated 200-voter precinct swarm canvas for mobile */
const MobileSwarmViewport: React.FC<{
  voters: SyntheticVoter[];
  categoryId: CategoryId;
  shares: Record<string, number>;
  compact?: boolean;
  highlightedBlocId?: BlocId | null;
  onTapBloc?: (blocId: BlocId) => void;
}> = ({ voters, categoryId, shares, compact = false, highlightedBlocId = null, onTapBloc }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const votersRef = useRef<SyntheticVoter[]>(voters);
  const [dims, setDims] = useState({ width: 360, height: compact ? 148 : 320 });

  useEffect(() => {
    const prevById = new Map(votersRef.current.map((v) => [v.id, v]));
    votersRef.current = voters.map((v) => {
      const prev = prevById.get(v.id);
      return prev ? { ...v, x: prev.x, y: prev.y, vx: prev.vx, vy: prev.vy } : { ...v };
    });
  }, [voters]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(260, Math.floor(entry.contentRect.width));
        const h = Math.max(compact ? 136 : 240, Math.floor(entry.contentRect.height));
        setDims({ width: w, height: h });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [compact]);

  const clusters = useMemo(
    () => computeClusterLayout(categoryId, shares, dims.width, dims.height),
    [categoryId, shares, dims.width, dims.height]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = dims.width * dpr;
    canvas.height = dims.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const clusterById = new Map(clusters.map((c) => [c.nomineeId, c]));
    let rafId = 0;

    const tick = () => {
      ctx.clearRect(0, 0, dims.width, dims.height);

      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, dims.width, dims.height);
      ctx.fillStyle = '#CBD5E1';
      for (let gx = 14; gx < dims.width; gx += 18) {
        for (let gy = 14; gy < dims.height; gy += 18) {
          ctx.fillRect(gx, gy, 1.2, 1.2);
        }
      }

      for (const cl of clusters) {
        const radius = compact
          ? Math.max(16, cl.targetRadius * 0.44)
          : Math.max(24, cl.targetRadius * 0.68);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cl.x, cl.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = cl.isLeader ? 'rgba(254, 243, 199, 0.45)' : 'rgba(226, 232, 240, 0.35)';
        ctx.fill();
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = cl.isLeader ? 1.4 : 1;
        ctx.strokeStyle = cl.isLeader ? '#D97706' : '#94A3B8';
        ctx.stroke();
        ctx.restore();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#0F172A';
        ctx.font = compact
          ? '600 9.5px Inter, -apple-system, sans-serif'
          : '600 11px Inter, -apple-system, sans-serif';
        const shortLabel = cl.name.length > 14 ? cl.name.slice(0, 13) + '…' : cl.name;
        ctx.fillText(shortLabel, cl.x, cl.y - radius - 4);

        ctx.fillStyle = cl.isLeader ? '#B45309' : '#64748B';
        ctx.font = compact
          ? '700 9px JetBrains Mono, ui-monospace, monospace'
          : '700 10px JetBrains Mono, ui-monospace, monospace';
        ctx.fillText(`${cl.sharePct.toFixed(0)}%`, cl.x, cl.y + radius + 10);
      }

      const list = votersRef.current;
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        const targetNom = v.currentBallot[categoryId];
        const cl = clusterById.get(targetNom) || clusters[0];
        if (!cl) continue;

        const ringR = compact
          ? Math.max(11, cl.targetRadius * 0.32)
          : Math.max(18, cl.targetRadius * 0.5);
        const angle = ((i * 137.5) % 360) * (Math.PI / 180);
        const rFrac = 0.25 + ((i * 29) % 75) / 100;
        const tx = cl.x + Math.cos(angle) * ringR * rFrac;
        const ty = cl.y + Math.sin(angle) * ringR * rFrac;

        v.vx = (v.vx + (tx - v.x) * 0.045) * 0.82;
        v.vy = (v.vy + (ty - v.y) * 0.045) * 0.82;
        v.x += v.vx;
        v.y += v.vy;

        const dimmed = highlightedBlocId && v.blocId !== highlightedBlocId;
        ctx.beginPath();
        ctx.arc(v.x, v.y, compact ? 2.1 : 2.8, 0, Math.PI * 2);
        ctx.fillStyle = v.blocColor;
        ctx.globalAlpha = dimmed ? 0.16 : 0.92;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [clusters, categoryId, dims, compact, highlightedBlocId]);

  const handleCanvasTap = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onTapBloc || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let nearest: SyntheticVoter | null = null;
    let minDist = 28;
    for (const v of votersRef.current) {
      const d = Math.hypot(v.x - x, v.y - y);
      if (d < minDist) {
        minDist = d;
        nearest = v;
      }
    }
    if (nearest) onTapBloc(nearest.blocId);
  };

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        onClick={handleCanvasTap}
        className="block h-full w-full touch-manipulation"
      />
    </div>
  );
};

export const MobileTradingShell: React.FC<MobileTradingShellProps> = ({
  replay,
  voters,
  sweepV10,
  sweepV11,
  sweepV12,
  categoryId,
  onSelectCategory,
  scenarioId,
  onSelectScenario,
  roundIndex,
  onRoundChange,
  isPlaying,
  onTogglePlay,
  playbackSpeed,
  onCycleSpeed,
  mode,
  isLiveLoading,
  liveError,
  onToggleMode,
  newsShock,
  onNewsShockChange,
}) => {
  const [activeTab, setActiveTab] = useState<MobileTab>('results');
  const [expandedNomId, setExpandedNomId] = useState<string | null>(null);
  const [selectedBlocId, setSelectedBlocId] = useState<BlocId>('BLOC_01');
  const [isRaceDrawerOpen, setIsRaceDrawerOpen] = useState<boolean>(false);

  const category = getCategory(categoryId);
  const catIdx = GLOBES_DATA.categories.findIndex((c) => c.id === categoryId);
  const handleStepCategory = (delta: number) => {
    const nextIdx = (catIdx + delta + GLOBES_DATA.categories.length) % GLOBES_DATA.categories.length;
    onSelectCategory(GLOBES_DATA.categories[nextIdx].id);
    setExpandedNomId(null);
  };
  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];
  const roundShares = currentRound.categoryShares[categoryId];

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
  const leaderPct = activeWinProbs[leader.id] ?? 0;
  const runnerUpPct = runnerUp ? activeWinProbs[runnerUp.id] ?? 0 : 0;
  const othersPct = Math.max(0, Number((100 - leaderPct - runnerUpPct).toFixed(1)));
  const leadMargin = Number((leaderPct - runnerUpPct).toFixed(1));
  const raceCall = getRaceCall(leaderPct);

  const apiCostLabel =
    mode === 'live'
      ? `$${(replay.tokenUsage?.estimatedCostUsd ?? 0).toFixed(4)}`
      : '$0.0000';

  const diffRows = useMemo(() => {
    if (!sweepV10 || !sweepV11 || !sweepV12) return [];
    const rows: Array<{
      catShort: string;
      nomName: string;
      p10: number;
      p11: number;
      p12: number;
      kalshi: number;
    }> = [];
    for (const cat of GLOBES_DATA.categories) {
      const w10 = sweepV10.categories[cat.id]?.winPct ?? {};
      const w11 = sweepV11.categories[cat.id]?.winPct ?? {};
      const w12 = sweepV12.categories[cat.id]?.winPct ?? {};
      const ranked = [...cat.nominees]
        .sort(
          (a, b) =>
            Math.max(w10[b.id] ?? 0, w11[b.id] ?? 0, w12[b.id] ?? 0, b.kalshi) -
            Math.max(w10[a.id] ?? 0, w11[a.id] ?? 0, w12[a.id] ?? 0, a.kalshi)
        )
        .slice(0, cat.id === 'picture-comedy' ? 3 : 2);
      for (const nom of ranked) {
        rows.push({
          catShort: cat.shortName,
          nomName: nom.name,
          p10: w10[nom.id] ?? 0,
          p11: w11[nom.id] ?? 0,
          p12: w12[nom.id] ?? 0,
          kalshi: nom.kalshi,
        });
      }
    }
    return rows;
  }, [sweepV10, sweepV11, sweepV12]);

  const selectedBlocSnap =
    currentRound.blocSnapshots.find((s) => s.blocId === selectedBlocId) ??
    currentRound.blocSnapshots[0];
  const selectedBlocMeta = getBloc(selectedBlocId);

  return (
    <div className="relative flex h-[100dvh] w-full flex-col bg-[#F7F8FA] text-[#0F172A] lg:hidden">
      {/* TOP LIGHT-MODE ELECTION DESK HEADER */}
      <header className="shrink-0 border-b border-[#E2E8F0] bg-white px-3.5 pt-2.5 pb-2 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Award className="h-3.5 w-3.5 shrink-0 text-[#D97706]" />
              <span className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#0F172A]">
                84th Globes · Forecast
              </span>
              <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold text-[#92400E]">
                R{currentRound.roundNumber}/4
              </span>
            </div>
            <div className="mt-0.5 whitespace-nowrap font-mono-tabular text-[9.5px] text-[#64748B]">
              200v · {replay.model.replace('gemini-', '')} · {apiCostLabel}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMode}
            disabled={isLiveLoading}
            className={`shrink-0 flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono-tabular text-[10px] font-bold transition ${
              mode === 'live'
                ? 'border-[#10B981] bg-[#0F172A] text-white'
                : 'border-[#E2E8F0] bg-[#0F172A] text-white'
            }`}
          >
            <Radio className="h-3 w-3 text-[#10B981]" />
            {isLiveLoading ? 'LIVE…' : mode === 'live' ? 'LIVE API' : 'REPLAY $0'}
          </button>
        </div>

        {/* RACE SWITCHER BAR (Prev / All 7 Races Drawer / Next) */}
        <div className="mt-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleStepCategory(-1)}
            aria-label="Previous race"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] active:bg-[#E2E8F0]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsRaceDrawerOpen(true)}
            className="flex h-8 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-left active:bg-[#F8FAFC]"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[#D97706]" />
              <span className="truncate text-[12px] font-bold text-[#0F172A]">
                {category.shortName}
              </span>
              <span className="font-mono-tabular text-[10px] text-[#64748B]">
                ({catIdx + 1}/7)
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span
                className={`rounded border px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold ${raceCall.badgeClass}`}
              >
                {raceCall.shortLabel}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleStepCategory(1)}
            aria-label="Next race"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] active:bg-[#E2E8F0]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {liveError && (
          <div className="mt-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-[10.5px] text-[#B91C1C]">
            {liveError}
          </div>
        )}
      </header>

      {/* SCROLLABLE MAIN TAB VIEWPORT */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3">
        {/* === TAB 1: ELECTION RESULTS === */}
        {activeTab === 'results' && (
          <div className="space-y-3 pb-4">
            <section className="card-editorial overflow-hidden">
              <div className="px-3.5 pt-3 pb-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#64748B]">
                    {category.name}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono-tabular text-[9px] font-bold ${raceCall.badgeClass}`}
                  >
                    {raceCall.projected && <CheckCircle2 className="h-2.5 w-2.5" />}
                    {raceCall.shortLabel}
                  </span>
                </div>

                <div className="mt-2 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: CANDIDATE_COLORS[0] }}
                      />
                      <span className="truncate text-[17px] font-extrabold text-[#0F172A]">
                        {leader.name}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono-tabular text-[12px] font-bold text-[#D97706]">
                      {leaderPct.toFixed(1)}%
                      <span className="ml-1.5 font-sans text-[10.5px] font-medium text-[#64748B]">
                        (+{leadMargin.toFixed(1)} pts)
                      </span>
                    </div>
                  </div>

                  {runnerUp && (
                    <div className="min-w-0 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <span className="truncate text-[13px] font-bold text-[#334155]">
                          {runnerUp.name}
                        </span>
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: CANDIDATE_COLORS[1] }}
                        />
                      </div>
                      <div className="mt-0.5 font-mono-tabular text-[12px] font-bold text-[#1E3A8A]">
                        {runnerUpPct.toFixed(1)}%
                      </div>
                    </div>
                  )}
                </div>

                {/* Election Margin Bar */}
                <div className="relative mt-2.5 h-3.5 w-full overflow-hidden rounded-md bg-[#E2E8F0]">
                  <div className="flex h-full w-full">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, leaderPct)}%`,
                        backgroundColor: CANDIDATE_COLORS[0],
                      }}
                    />
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100 - leaderPct, runnerUpPct)}%`,
                        backgroundColor: CANDIDATE_COLORS[1],
                      }}
                    />
                    {othersPct > 0 && (
                      <div
                        className="h-full bg-[#94A3B8] transition-all duration-300"
                        style={{ width: `${othersPct}%` }}
                      />
                    )}
                  </div>
                  <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-white shadow-xs" />
                </div>

                <div className="mt-1.5 flex items-center justify-between font-mono-tabular text-[9.5px] text-[#64748B]">
                  <span>N=100 Swarm Forecast</span>
                  <span>50% mark</span>
                  <span>Kalshi {category.kalshiVolume}</span>
                </div>
              </div>

              {/* Mini Light-Mode Swarm Strip */}
              <div className="border-t border-[#E2E8F0]">
                <div className="h-[144px] w-full">
                  <MobileSwarmViewport
                    voters={voters}
                    categoryId={categoryId}
                    shares={roundShares}
                    compact
                  />
                </div>
                <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-white px-3 py-1.5">
                  <span className="font-mono-tabular text-[9.5px] text-[#64748B]">
                    R{currentRound.roundNumber}/4 · {currentRound.phaseName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('swarm')}
                    className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono-tabular text-[9.5px] font-semibold text-[#0F172A]"
                  >
                    Live Swarm →
                  </button>
                </div>
              </div>
            </section>

            {/* CANDIDATE RESULTS TABLE */}
            <section className="card-editorial overflow-hidden">
              <div className="grid grid-cols-[1fr_54px_50px_54px] items-center gap-1 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono-tabular text-[9.5px] font-bold uppercase tracking-wider text-[#64748B]">
                <span>Nominee</span>
                <span className="text-right">Swarm</span>
                <span className="text-right">Kalshi</span>
                <span className="text-right">Edge</span>
              </div>

              <div className="divide-y divide-[#F1F5F9]">
                {sortedNominees.map((nom, idx) => {
                  const swarmPct = activeWinProbs[nom.id] ?? 0;
                  const edge = Number((swarmPct - nom.kalshi).toFixed(1));
                  const isExpanded = expandedNomId === nom.id;
                  const accentColor = CANDIDATE_COLORS[idx] ?? '#94A3B8';

                  return (
                    <div key={nom.id}>
                      <button
                        type="button"
                        onClick={() => setExpandedNomId(isExpanded ? null : nom.id)}
                        className="relative w-full px-3 py-2.5 text-left active:bg-[#F8FAFC]"
                      >
                        <span
                          className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r"
                          style={{ backgroundColor: accentColor }}
                        />
                        <div className="grid grid-cols-[1fr_54px_50px_54px] items-center gap-1">
                          <div className="min-w-0 pr-1">
                            <div className="flex items-center gap-1">
                              <span className="truncate text-[13px] font-bold text-[#0F172A]">
                                {nom.name}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="h-3 w-3 shrink-0 text-[#94A3B8]" />
                              ) : (
                                <ChevronDown className="h-3 w-3 shrink-0 text-[#94A3B8]" />
                              )}
                            </div>
                            <div className="truncate text-[10.5px] text-[#64748B]">
                              {nom.film} · {nom.distributor}
                            </div>
                          </div>

                          <div className="text-right font-mono-tabular text-[13px] font-bold text-[#0F172A]">
                            {swarmPct.toFixed(1)}%
                          </div>
                          <div className="text-right font-mono-tabular text-[12px] text-[#475569]">
                            {nom.kalshi}%
                          </div>
                          <div className="text-right font-mono-tabular">
                            <span
                              className={`inline-block rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white ${
                                edge >= 0 ? 'bg-[#10B981]' : 'bg-[#EF4444]'
                              }`}
                            >
                              {edge >= 0 ? '+' : ''}
                              {edge.toFixed(1)}
                            </span>
                          </div>
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="border-t border-[#F1F5F9] bg-[#F8FAFC] px-3.5 py-2.5 text-[11px] space-y-1.5">
                          <div>
                            <span className="font-mono-tabular text-[9.5px] font-bold uppercase text-[#B45309]">
                              Pre-Jan 2 Precursors:{' '}
                            </span>
                            <span className="text-[#334155]">{nom.precursors}</span>
                          </div>
                          <div>
                            <span className="font-mono-tabular text-[9.5px] font-bold uppercase text-[#1E3A8A]">
                              Path to Victory:{' '}
                            </span>
                            <span className="text-[#475569]">{nom.winPath}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* NEWS SHOCKS 2-COLUMN GRID */}
            <section className="card-editorial p-2.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.06em] text-[#B45309]">
                  <Zap className="h-3 w-3 text-[#D97706]" />
                  Inject News Shock
                </span>
                <span className="font-mono-tabular text-[9.5px] text-[#64748B]">Pre-Jan 2</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {NEWS_SHOCK_OPTIONS.map((opt, idx) => {
                  const active = newsShock === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onNewsShockChange(opt.id)}
                      className={`${idx === 0 ? 'col-span-2' : ''} rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                        active
                          ? 'border-[#D97706] bg-[#FFFBEB] text-[#92400E]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* SCENARIO MODELS */}
            <section className="card-editorial p-2.5">
              <div className="mb-1.5 flex items-center gap-1 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.06em] text-[#64748B]">
                <Sliders className="h-3 w-3 text-[#1E3A8A]" />
                Electorate Scenarios
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {GLOBES_DATA.scenarios.map((sc) => {
                  const active = sc.id === scenarioId;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => onSelectScenario(sc.id)}
                      className={`rounded-lg border px-2.5 py-2 text-left text-[11px] font-semibold transition ${
                        active
                          ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]'
                      }`}
                    >
                      {sc.shortLabel}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* === TAB 2: SWARM === */}
        {activeTab === 'swarm' && (
          <div className="flex h-full flex-col gap-2 pb-2">
            <div className="card-editorial p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onTogglePlay}
                    className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0F172A] text-white"
                    aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={onCycleSpeed}
                    className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 font-mono-tabular text-[10px] font-bold text-[#0F172A]"
                  >
                    {playbackSpeed}x
                  </button>
                </div>
                <span className="truncate font-mono-tabular text-[10px] font-semibold text-[#334155]">
                  {currentRound.phaseName} · {currentRound.dateLabel}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1">
                {replay.rounds.map((r, idx) => {
                  const shortPhase = ['Drop', 'Wave', 'Pivot', 'Lock'][idx] ?? `R${r.roundNumber}`;
                  return (
                    <button
                      key={r.roundNumber}
                      type="button"
                      onClick={() => onRoundChange(idx)}
                      className={`rounded-md py-1 text-center font-mono-tabular transition ${
                        idx === roundIndex
                          ? 'bg-[#D97706] text-white'
                          : 'bg-[#F1F5F9] text-[#475569]'
                      }`}
                    >
                      <div className="text-[10px] font-bold leading-none">R{r.roundNumber}</div>
                      <div className="mt-0.5 text-[8.5px] leading-none opacity-90">{shortPhase}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="card-editorial relative min-h-[240px] flex-1 overflow-hidden">
              <MobileSwarmViewport
                voters={voters}
                categoryId={categoryId}
                shares={roundShares}
                highlightedBlocId={selectedBlocId}
                onTapBloc={(blocId) => setSelectedBlocId(blocId)}
              />
            </div>

            <div className="shrink-0 space-y-2">
              <div className="grid grid-cols-3 gap-1">
                {GLOBES_DATA.blocs.map((b) => {
                  const active = b.id === selectedBlocId;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBlocId(b.id)}
                      className={`flex items-center justify-between gap-1 rounded-md border px-1.5 py-1 text-left font-mono-tabular text-[9.5px] font-semibold ${
                        active
                          ? 'border-[#D97706] bg-[#FFFBEB] text-[#92400E]'
                          : 'border-[#E2E8F0] bg-white text-[#475569]'
                      }`}
                    >
                      <span className="flex items-center gap-1 min-w-0">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: b.color }}
                        />
                        <span className="truncate">{b.shortName.split(' ')[0]}</span>
                      </span>
                      <span className="shrink-0 text-[9px] text-[#64748B]">{b.share}%</span>
                    </button>
                  );
                })}
              </div>

              {selectedBlocSnap && (
                <div className="card-editorial p-2.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0F172A]">
                      {selectedBlocMeta.name} ({selectedBlocMeta.share}%)
                    </span>
                    <span className="flex items-center gap-1 font-mono-tabular text-[9px] font-bold text-[#B45309]">
                      <Lock className="h-2.5 w-2.5" />
                      KPMG Ballot
                    </span>
                  </div>
                  <p className="mt-1 text-[#334155] leading-snug">
                    “{selectedBlocSnap.privateSecretBallot}”
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* === TAB 3: PRECINCTS === */}
        {activeTab === 'precincts' && (
          <div className="space-y-2.5 pb-4">
            <div className="card-editorial flex items-center justify-between px-3 py-2">
              <div>
                <div className="font-mono-tabular text-[10px] font-bold uppercase text-[#B45309]">
                  Live Ballot Wire · Round {currentRound.roundNumber}/4
                </div>
                <div className="text-[11px] text-[#64748B]">{currentRound.headline}</div>
              </div>
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#10B981]" />
            </div>

            {currentRound.blocSnapshots.map((snap) => {
              const bloc = getBloc(snap.blocId);
              return (
                <article key={snap.blocId} className="card-editorial p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: bloc.color }}
                      />
                      <span className="truncate text-[12.5px] font-bold text-[#0F172A]">
                        {bloc.name}
                      </span>
                    </div>
                    <span className="shrink-0 rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#475569]">
                      {bloc.share}% · {bloc.voterCount}v
                    </span>
                  </div>

                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2">
                    <div className="mb-0.5 flex items-center gap-1 font-mono-tabular text-[9px] font-bold uppercase text-[#1E3A8A]">
                      <Eye className="h-3 w-3" />
                      Public Screening Buzz
                    </div>
                    <p className="text-[11.5px] leading-snug text-[#334155]">“{snap.publicBuzz}”</p>
                  </div>

                  <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-2">
                    <div className="mb-0.5 flex items-center gap-1 font-mono-tabular text-[9px] font-bold uppercase text-[#B45309]">
                      <EyeOff className="h-3 w-3" />
                      Private Secret Ballot (KPMG Firewall)
                    </div>
                    <p className="text-[11.5px] leading-snug text-[#78350F]">
                      “{snap.privateSecretBallot}”
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* === TAB 4: DIFF === */}
        {activeTab === 'diff' && (
          <div className="space-y-3 pb-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="card-editorial p-3">
                <div className="font-mono-tabular text-[9.5px] uppercase text-[#64748B]">
                  Overall MAE vs Kalshi
                </div>
                <div className="mt-1 font-mono-tabular text-[18px] font-bold text-[#059669]">
                  {sweepV12?.calibration?.overall?.maeVsKalshi.toFixed(2)}pp
                </div>
                <div className="font-mono-tabular text-[10px] text-[#64748B]">
                  {sweepV10?.calibration?.overall?.maeVsKalshi.toFixed(2)} →{' '}
                  {sweepV11?.calibration?.overall?.maeVsKalshi.toFixed(2)} →{' '}
                  {sweepV12?.calibration?.overall?.maeVsKalshi.toFixed(2)}
                </div>
              </div>

              <div className="card-editorial p-3">
                <div className="font-mono-tabular text-[9.5px] uppercase text-[#64748B]">
                  Brier Distance (N=100)
                </div>
                <div className="mt-1 font-mono-tabular text-[18px] font-bold text-[#B45309]">
                  {sweepV12?.calibration?.overall?.brierVsKalshi.toFixed(4)}
                </div>
                <div className="font-mono-tabular text-[10px] text-[#64748B]">
                  {sweepV10?.calibration?.overall?.brierVsKalshi.toFixed(4)} →{' '}
                  {sweepV11?.calibration?.overall?.brierVsKalshi.toFixed(4)} →{' '}
                  {sweepV12?.calibration?.overall?.brierVsKalshi.toFixed(4)}
                </div>
              </div>
            </div>

            <div className="card-editorial overflow-hidden">
              <div className="grid grid-cols-[1fr_42px_42px_48px_46px] gap-1 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono-tabular text-[9.5px] font-bold uppercase text-[#64748B]">
                <span>Nominee</span>
                <span className="text-right">v1.0</span>
                <span className="text-right">v1.1</span>
                <span className="text-right text-[#B45309]">v1.2</span>
                <span className="text-right">Kalshi</span>
              </div>
              <div className="divide-y divide-[#F1F5F9]">
                {diffRows.map((row) => (
                  <div
                    key={`${row.catShort}-${row.nomName}`}
                    className="grid grid-cols-[1fr_42px_42px_48px_46px] items-center gap-1 px-3 py-2 font-mono-tabular text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-sans text-[11.5px] font-semibold text-[#0F172A]">
                        {row.nomName}
                      </div>
                      <div className="truncate text-[9.5px] text-[#64748B]">{row.catShort}</div>
                    </div>
                    <span className="text-right text-[#94A3B8]">{row.p10.toFixed(0)}%</span>
                    <span className="text-right text-[#64748B]">{row.p11.toFixed(0)}%</span>
                    <span className="text-right font-bold text-[#0F172A]">
                      {row.p12.toFixed(0)}%
                    </span>
                    <span className="text-right text-[#475569]">{row.kalshi}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* FIXED BOTTOM NAVIGATION */}
      <nav
        aria-label="Mobile navigation"
        className="shrink-0 grid grid-cols-4 border-t border-[#E2E8F0] bg-white px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {(
          [
            { id: 'results', label: 'Results', icon: Vote },
            { id: 'swarm', label: 'Swarm', icon: Activity },
            { id: 'precincts', label: 'Wire', icon: Users },
            { id: 'diff', label: 'Diff', icon: GitCompareArrows },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 transition ${
                active ? 'text-[#D97706]' : 'text-[#64748B]'
              }`}
            >
              <Icon className="h-4.5 w-4.5" />
              <span className="text-[10px] font-semibold">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* ALL-7 RACES DRAWER */}
      {isRaceDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/45 backdrop-blur-xs"
          onClick={() => setIsRaceDrawerOpen(false)}
        >
          <div
            className="max-h-[82dvh] overflow-y-auto rounded-t-2xl border-t border-[#E2E8F0] bg-white px-3.5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2.5 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#0F172A]">
                  All 7 Golden Globe Races
                </div>
                <div className="text-[11px] text-[#64748B]">
                  Live N=100 forecast & race ratings
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRaceDrawerOpen(false)}
                aria-label="Close race picker"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              {GLOBES_DATA.categories.map((cat) => {
                const active = cat.id === categoryId;
                const catProbs =
                  scenarioId === 'baseline-consensus' &&
                  newsShock === 'NONE' &&
                  sweepV12?.categories?.[cat.id]
                    ? sweepV12.categories[cat.id].winPct
                    : replay.scenarioWinProbs[cat.id];
                const ranked = [...cat.nominees].sort(
                  (a, b) => (catProbs[b.id] ?? 0) - (catProbs[a.id] ?? 0)
                );
                const topNom = ranked[0];
                const secondNom = ranked[1];
                const topPct = catProbs[topNom.id] ?? 0;
                const secondPct = secondNom ? catProbs[secondNom.id] ?? 0 : 0;
                const margin = Number((topPct - secondPct).toFixed(1));
                const call = getRaceCall(topPct);

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat.id);
                      setExpandedNomId(null);
                      setIsRaceDrawerOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                      active
                        ? 'border-[#D97706] bg-[#FFFBEB]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-semibold uppercase text-[#64748B]">
                          {cat.shortName}
                        </span>
                        <span
                          className={`rounded border px-1 py-0.2 font-mono-tabular text-[8.5px] font-bold ${call.badgeClass}`}
                        >
                          {call.shortLabel}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[13px] font-bold text-[#0F172A]">
                        {topNom.name}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono-tabular">
                      <div className="text-[13px] font-bold text-[#D97706]">
                        {topPct.toFixed(0)}%
                      </div>
                      <div className="text-[10px] text-[#64748B]">+{margin.toFixed(0)} pts</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
