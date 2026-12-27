import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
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
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { GLOBES_DATA, getBloc, getCategory } from '../data/globes2027';
import {
  NEWS_SHOCK_OPTIONS,
  computeClusterLayout,
  computeContrarianEdge,
} from '../sim/engine';
import type {
  BlocId,
  CategoryId,
  NewsShockId,
  ReplaySeed,
  ScenarioId,
  SweepBenchmark,
  SyntheticVoter,
} from '../sim/types';

type MobileTab = 'markets' | 'swarm' | 'tape' | 'diff';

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

/** Lightweight 60fps animated 200-voter swarm canvas sized cleanly for mobile cards & full-screen tab */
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
  const [dims, setDims] = useState({ width: 360, height: compact ? 156 : 360 });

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
        const h = Math.max(compact ? 140 : 280, Math.floor(entry.contentRect.height));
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

      // Subtle radial depth glow
      const bg = ctx.createRadialGradient(
        dims.width * 0.5,
        dims.height * 0.48,
        12,
        dims.width * 0.5,
        dims.height * 0.48,
        Math.max(dims.width, dims.height) * 0.65
      );
      bg.addColorStop(0, 'rgba(212, 175, 55, 0.05)');
      bg.addColorStop(1, 'rgba(11, 12, 15, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, dims.width, dims.height);

      // Draw contender cluster rings & compact labels
      for (const cl of clusters) {
        const radius = compact
          ? Math.max(16, cl.targetRadius * 0.44)
          : Math.max(24, cl.targetRadius * 0.68);
        ctx.beginPath();
        ctx.arc(cl.x, cl.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = cl.isLeader ? 'rgba(212, 175, 55, 0.09)' : 'rgba(242, 237, 228, 0.03)';
        ctx.fill();
        ctx.lineWidth = cl.isLeader ? 1.4 : 0.9;
        ctx.strokeStyle = cl.isLeader
          ? 'rgba(212, 175, 55, 0.48)'
          : 'rgba(242, 237, 228, 0.14)';
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = cl.isLeader ? '#F8E7B2' : '#B7BDCB';
        ctx.font = compact
          ? '600 9.5px "Plus Jakarta Sans", system-ui, sans-serif'
          : '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
        const shortLabel = cl.name.length > 14 ? cl.name.slice(0, 13) + '…' : cl.name;
        ctx.fillText(shortLabel, cl.x, cl.y - radius - 5);

        ctx.fillStyle = cl.isLeader ? '#D4AF37' : '#858C9B';
        ctx.font = compact
          ? '600 9px "IBM Plex Mono", monospace'
          : '600 10px "IBM Plex Mono", monospace';
        ctx.fillText(`${cl.sharePct.toFixed(0)}%`, cl.x, cl.y + radius + 11);
      }

      // Update & draw 200 voter particles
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
    if (nearest) {
      onTapBloc(nearest.blocId);
    }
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
  const [activeTab, setActiveTab] = useState<MobileTab>('markets');
  const [expandedNomId, setExpandedNomId] = useState<string | null>(null);
  const [selectedBlocId, setSelectedBlocId] = useState<BlocId>('BLOC_01');
  const [isMarketPickerOpen, setIsMarketPickerOpen] = useState<boolean>(false);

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
  const leaderSwarm = activeWinProbs[leader.id] ?? 0;
  const leaderEdge = Number((leaderSwarm - leader.kalshi).toFixed(1));
  const contrarianEdge = useMemo(
    () => computeContrarianEdge(categoryId, activeWinProbs),
    [categoryId, activeWinProbs]
  );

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
      edge12: number;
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
        const p12 = w12[nom.id] ?? 0;
        rows.push({
          catShort: cat.shortName,
          nomName: nom.name,
          p10: w10[nom.id] ?? 0,
          p11: w11[nom.id] ?? 0,
          p12,
          kalshi: nom.kalshi,
          edge12: Number((p12 - nom.kalshi).toFixed(1)),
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
    <div className="relative flex h-[100dvh] w-full flex-col bg-[#0B0C0F] text-[#F2EDE4] lg:hidden">
      {/* TOP STICKY TRADING APP HUD BAR */}
      <header className="shrink-0 border-b border-[#F2EDE4]/10 bg-[#0E1016]/95 px-3.5 pt-2.5 pb-2 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#3EC996] shadow-[0_0_8px_#3EC996]" />
              <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.12em] text-[#D4AF37]">
                GLOBES 2027 · v1.2
              </span>
              <span className="rounded bg-[#171B24] px-1.5 py-0.5 font-mono-tabular text-[9px] text-[#9AA1B0]">
                R{currentRound.roundNumber}/4
              </span>
            </div>
            <div className="mt-0.5 whitespace-nowrap font-mono-tabular text-[9.5px] text-[#8E95A4]">
              200v · {replay.model.replace('gemini-', '')} · {apiCostLabel}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMode}
            disabled={isLiveLoading}
            className={`shrink-0 flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-tabular text-[10px] font-bold transition ${
              mode === 'live'
                ? 'border-[#3EC996]/60 bg-[#3EC996]/18 text-[#6EE7B7]'
                : 'border-[#D4AF37]/45 bg-[#D4AF37]/12 text-[#F8E7B2]'
            }`}
          >
            <Radio className="h-3 w-3" />
            {isLiveLoading ? 'LIVE…' : mode === 'live' ? 'LIVE API' : 'REPLAY $0'}
          </button>
        </div>

        {/* TRADING-APP MARKET SWITCHER BAR (Prev / Watchlist Sheet Trigger / Next) */}
        <div className="mt-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleStepCategory(-1)}
            aria-label="Previous market"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#F2EDE4]/10 bg-[#141720] text-[#B8BECB] active:bg-[#1D2230]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsMarketPickerOpen(true)}
            className="flex h-8 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-[#D4AF37]/45 bg-[#151822] px-2.5 text-left active:bg-[#1C202E]"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
              <span className="truncate text-[11.5px] font-bold text-[#F2EDE4]">
                {category.shortName}
              </span>
              <span className="font-mono-tabular text-[10px] text-[#7E8594]">
                ({catIdx + 1}/7)
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="font-mono-tabular text-[11px] font-bold text-[#F8E7B2]">
                {leaderSwarm.toFixed(0)}¢
              </span>
              <span
                className={`font-mono-tabular text-[10px] font-bold ${
                  leaderEdge >= 0 ? 'text-[#3EC996]' : 'text-[#E56B6F]'
                }`}
              >
                {leaderEdge >= 0 ? '+' : ''}
                {leaderEdge.toFixed(0)}pp
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#9AA1B0]" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleStepCategory(1)}
            aria-label="Next market"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#F2EDE4]/10 bg-[#141720] text-[#B8BECB] active:bg-[#1D2230]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {liveError && (
          <div className="mt-2 rounded-md border border-[#E56B6F]/35 bg-[#E56B6F]/10 px-2.5 py-1.5 text-[10.5px] text-[#F4B4B6]">
            {liveError}
          </div>
        )}
      </header>

      {/* SCROLLABLE MAIN TAB VIEWPORT */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3">
        {/* === TAB 1: MARKETS (TRADING APP ORDER BOOK + LIVE MINI SWARM) === */}
        {activeTab === 'markets' && (
          <div className="space-y-3 pb-4">
            {/* HERO CONTRACT CARD + FRAME-1 LIVING SWARM STRIP */}
            <section className="overflow-hidden rounded-2xl border border-[#F2EDE4]/12 bg-gradient-to-b from-[#151822] to-[#101218]">
              <div className="px-3.5 pt-3 pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9AA1B0]">
                        {category.name}
                      </span>
                      {newsShock !== 'NONE' && (
                        <span className="rounded bg-[#E56B6F]/20 px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold text-[#F49A9D]">
                          SHOCK ON
                        </span>
                      )}
                    </div>
                    <h1 className="font-editorial mt-0.5 text-[22px] font-bold leading-tight text-[#F2EDE4]">
                      {leader.name}
                    </h1>
                    <p className="text-[11px] text-[#8E95A4]">
                      {leader.film} · {leader.distributor}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="font-mono-tabular text-[26px] font-bold leading-none text-[#F8E7B2]">
                      {leaderSwarm.toFixed(1)}
                      <span className="text-[14px] text-[#D4AF37]">%</span>
                    </div>
                    <div
                      className={`mt-1 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-bold ${
                        leaderEdge >= 0
                          ? 'bg-[#3EC996]/15 text-[#3EC996]'
                          : 'bg-[#E56B6F]/15 text-[#E56B6F]'
                      }`}
                    >
                      {leaderEdge >= 0 ? (
                        <ArrowUpRight className="h-3 w-3" />
                      ) : (
                        <ArrowDownRight className="h-3 w-3" />
                      )}
                      {leaderEdge >= 0 ? '+' : ''}
                      {leaderEdge.toFixed(1)}pp vs Kalshi
                    </div>
                  </div>
                </div>

                {/* Kalshi / Polymarket / Top Edge Strip */}
                <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                  <div className="rounded-lg border border-[#F2EDE4]/8 bg-[#0D0F14]/80 px-2.5 py-1.5">
                    <div className="font-mono-tabular text-[9px] uppercase text-[#7E8594]">
                      Kalshi YES
                    </div>
                    <div className="font-mono-tabular text-[13px] font-bold text-[#F2EDE4]">
                      {leader.kalshi}¢
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#F2EDE4]/8 bg-[#0D0F14]/80 px-2.5 py-1.5">
                    <div className="font-mono-tabular text-[9px] uppercase text-[#7E8594]">
                      Polymarket
                    </div>
                    <div className="font-mono-tabular text-[13px] font-bold text-[#F2EDE4]">
                      {leader.polymarket != null ? `${leader.polymarket}¢` : '—'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#D4AF37]/25 bg-[#D4AF37]/8 px-2.5 py-1.5">
                    <div className="font-mono-tabular text-[9px] uppercase text-[#D4AF37]">
                      Max Alpha
                    </div>
                    <div className="truncate font-mono-tabular text-[12px] font-bold text-[#F8E7B2]">
                      {contrarianEdge.deltaVsKalshi >= 0 ? '+' : ''}
                      {contrarianEdge.deltaVsKalshi.toFixed(1)}pp
                    </div>
                  </div>
                </div>
              </div>

              {/* Embedded Live 200-Voter Swarm Canvas Strip (Frame-1 Living Motion) */}
              <div className="border-t border-[#F2EDE4]/8 bg-[#0B0C0F]/80">
                <div className="h-[148px] w-full">
                  <MobileSwarmViewport
                    voters={voters}
                    categoryId={categoryId}
                    shares={roundShares}
                    compact
                  />
                </div>
                <div className="flex items-center justify-between border-t border-[#F2EDE4]/6 bg-[#0E1016]/90 px-3 py-1.5">
                  <span className="font-mono-tabular text-[9.5px] text-[#A2A9B8]">
                    R{currentRound.roundNumber}/4 · {currentRound.phaseName} ({currentRound.dateLabel})
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('swarm')}
                    className="rounded-full border border-[#D4AF37]/40 bg-[#141720] px-2 py-0.5 font-mono-tabular text-[9.5px] font-semibold text-[#F8E7B2]"
                  >
                    Expand Swarm →
                  </button>
                </div>
              </div>
            </section>

            {/* INJECT NEWS SHOCK 2-COLUMN GRID (No horizontal scrolling) */}
            <section className="rounded-xl border border-[#F2EDE4]/10 bg-[#12151D] p-2.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.12em] text-[#D4AF37]">
                  <Zap className="h-3 w-3" />
                  Inject Late-Dec News Shock
                </span>
                <span className="font-mono-tabular text-[9.5px] text-[#7E8594]">
                  Pre-Jan 2 Lock
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {NEWS_SHOCK_OPTIONS.map((opt, idx) => {
                  const active = newsShock === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onNewsShockChange(opt.id)}
                      className={`${idx === 0 ? 'col-span-2' : ''} rounded-lg border px-2.5 py-1.5 text-left font-mono-tabular text-[10.5px] font-semibold transition ${
                        active
                          ? opt.id === 'NONE'
                            ? 'border-[#D4AF37]/60 bg-[#D4AF37]/20 text-[#F8E7B2]'
                            : 'border-[#E56B6F]/70 bg-[#E56B6F]/20 text-[#FFD0D2]'
                          : 'border-[#F2EDE4]/10 bg-[#171B24] text-[#9AA1B0]'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* CONTRACT ORDER BOOK LIST */}
            <section className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.12em] text-[#9AA1B0]">
                  Contracts · Swarm vs. Markets
                </span>
                <span className="font-mono-tabular text-[10px] text-[#7E8594]">
                  Tap card for catalysts
                </span>
              </div>

              {sortedNominees.map((nom, idx) => {
                const swarmPct = activeWinProbs[nom.id] ?? 0;
                const liveShare = roundShares[nom.id] ?? 0;
                const edge = Number((swarmPct - nom.kalshi).toFixed(1));
                const isExpanded = expandedNomId === nom.id;
                const isLeader = idx === 0;

                return (
                  <div
                    key={nom.id}
                    className={`overflow-hidden rounded-xl border transition ${
                      isLeader
                        ? 'border-[#D4AF37]/40 bg-[#151822]'
                        : 'border-[#F2EDE4]/10 bg-[#11141C]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedNomId(isExpanded ? null : nom.id)}
                      className="w-full px-3 py-2.5 text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[13.5px] font-bold text-[#F2EDE4]">
                              {nom.name}
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[#7E8594]" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7E8594]" />
                            )}
                          </div>
                          <div className="truncate text-[11px] text-[#8E95A4]">
                            {nom.film} · {nom.distributor} · R{currentRound.roundNumber} share{' '}
                            {liveShare.toFixed(0)}%
                          </div>
                        </div>

                        {/* Trading YES Price Pill + Edge */}
                        <div className="flex shrink-0 items-center gap-2">
                          <div className="text-right">
                            <div className="font-mono-tabular text-[10px] text-[#8E95A4]">
                              K {nom.kalshi}¢
                              {nom.polymarket != null ? ` · P ${nom.polymarket}¢` : ''}
                            </div>
                            <div
                              className={`font-mono-tabular text-[10.5px] font-bold ${
                                edge >= 0 ? 'text-[#3EC996]' : 'text-[#E56B6F]'
                              }`}
                            >
                              {edge >= 0 ? '+' : ''}
                              {edge.toFixed(1)}pp
                            </div>
                          </div>

                          <div
                            className={`min-w-[58px] rounded-lg border px-2 py-1.5 text-center font-mono-tabular text-[13px] font-bold ${
                              isLeader
                                ? 'border-[#D4AF37]/60 bg-[#D4AF37]/20 text-[#F8E7B2]'
                                : 'border-[#3EC996]/30 bg-[#3EC996]/12 text-[#7CE5BC]'
                            }`}
                          >
                            {swarmPct.toFixed(0)}¢
                          </div>
                        </div>
                      </div>

                      {/* Sleek Probability Bar (Swarm vs Kalshi tick) */}
                      <div className="relative mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1C202B]">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isLeader ? 'bg-[#D4AF37]' : 'bg-[#3EC996]/75'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(1, swarmPct))}%` }}
                        />
                        <div
                          className="absolute top-0 h-full w-0.5 bg-[#F2EDE4]/85"
                          style={{ left: `${Math.min(99, Math.max(1, nom.kalshi))}%` }}
                          title={`Kalshi ${nom.kalshi}%`}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-[#F2EDE4]/8 bg-[#0D0F15] px-3 py-2.5 text-[11px] space-y-1.5">
                        <div>
                          <span className="font-mono-tabular text-[9.5px] uppercase text-[#D4AF37]">
                            Pre-Jan 2 Precursors:{' '}
                          </span>
                          <span className="text-[#CBD1DC]">{nom.precursors}</span>
                        </div>
                        <div>
                          <span className="font-mono-tabular text-[9.5px] uppercase text-[#3EC996]">
                            Win Path:{' '}
                          </span>
                          <span className="text-[#A8AEBC]">{nom.winPath}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>

            {/* SCENARIO STRESS TESTS */}
            <section className="rounded-xl border border-[#F2EDE4]/10 bg-[#12151D] p-2.5">
              <div className="mb-1.5 flex items-center gap-1 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.12em] text-[#9AA1B0]">
                <Sliders className="h-3 w-3 text-[#D4AF37]" />
                Stress-Test Scenarios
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
                          ? 'border-[#D4AF37]/60 bg-[#D4AF37]/16 text-[#F8E7B2]'
                          : 'border-[#F2EDE4]/8 bg-[#161923] text-[#9AA1B0]'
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

        {/* === TAB 2: FULL-SCREEN INTERACTIVE SWARM CANVAS === */}
        {activeTab === 'swarm' && (
          <div className="flex h-full flex-col gap-2 pb-2">
            {/* Playback + Labeled 4-Round Voting Timeline (R1-R4) */}
            <div className="rounded-xl border border-[#F2EDE4]/10 bg-[#12151D] p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onTogglePlay}
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D4AF37] text-[#0B0C0F]"
                    aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={onCycleSpeed}
                    className="rounded-lg border border-[#F2EDE4]/12 bg-[#171B24] px-2 py-1 font-mono-tabular text-[10px] font-bold text-[#F2EDE4]"
                  >
                    {playbackSpeed}x
                  </button>
                </div>

                <span className="truncate font-mono-tabular text-[10px] font-semibold text-[#F8E7B2]">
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
                          ? 'bg-[#D4AF37] text-[#0B0C0F]'
                          : 'bg-[#171B24] text-[#9AA1B0]'
                      }`}
                    >
                      <div className="text-[10px] font-bold leading-none">R{r.roundNumber}</div>
                      <div className="mt-0.5 text-[8.5px] leading-none opacity-85">
                        {shortPhase}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive 200-Voter Canvas */}
            <div className="relative min-h-[240px] flex-1 overflow-hidden rounded-2xl border border-[#F2EDE4]/12 bg-[#0E1016]">
              <MobileSwarmViewport
                voters={voters}
                categoryId={categoryId}
                shares={roundShares}
                highlightedBlocId={selectedBlocId}
                onTapBloc={(blocId) => setSelectedBlocId(blocId)}
              />
              <div className="pointer-events-none absolute top-2 left-2.5 right-2.5 flex items-center justify-between">
                <span className="rounded bg-[#0B0C0F]/85 px-2 py-0.5 font-mono-tabular text-[9.5px] text-[#F8E7B2]">
                  {category.shortName}
                </span>
                <span className="rounded bg-[#0B0C0F]/85 px-2 py-0.5 font-mono-tabular text-[9px] text-[#8E95A4]">
                  Tap bloc below to inspect
                </span>
              </div>
            </div>

            {/* 3-Column 9-Bloc Grid (All 9 visible at once, no horizontal sliding) + God's-Eye Drawer */}
            <div className="shrink-0 space-y-2">
              <div className="grid grid-cols-3 gap-1">
                {GLOBES_DATA.blocs.map((b) => {
                  const active = b.id === selectedBlocId;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBlocId(b.id)}
                      className={`flex items-center justify-between gap-1 rounded-lg border px-1.5 py-1 text-left font-mono-tabular text-[9.5px] font-semibold transition ${
                        active
                          ? 'border-[#D4AF37]/70 bg-[#D4AF37]/16 text-[#F8E7B2]'
                          : 'border-[#F2EDE4]/10 bg-[#141720] text-[#9AA1B0]'
                      }`}
                    >
                      <span className="flex items-center gap-1 min-w-0">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: b.color }}
                        />
                        <span className="truncate">{b.shortName.split(' ')[0]}</span>
                      </span>
                      <span className="shrink-0 text-[9px] opacity-80">{b.share}%</span>
                    </button>
                  );
                })}
              </div>

              {selectedBlocSnap && (
                <div className="rounded-xl border border-[#D4AF37]/30 bg-[#13161F] p-2.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#F8E7B2]">
                      {selectedBlocMeta.name} ({selectedBlocMeta.share}%)
                    </span>
                    <span className="flex items-center gap-1 font-mono-tabular text-[9px] text-[#E56B6F]">
                      <Lock className="h-2.5 w-2.5" />
                      KPMG Private
                    </span>
                  </div>
                  <p className="mt-1 text-[#CBD1DC] leading-snug">
                    “{selectedBlocSnap.privateSecretBallot}”
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* === TAB 3: TAPE (GOD'S-EYE PUBLIC VS PRIVATE BALLOT FLOW) === */}
        {activeTab === 'tape' && (
          <div className="space-y-2.5 pb-4">
            <div className="flex items-center justify-between rounded-xl border border-[#D4AF37]/25 bg-[#141720] px-3 py-2">
              <div>
                <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.12em] text-[#D4AF37]">
                  God’s-Eye Ballot Tape · Round {currentRound.roundNumber}/4
                </div>
                <div className="text-[11px] text-[#9AA1B0]">{currentRound.headline}</div>
              </div>
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#3EC996]" />
            </div>

            {currentRound.blocSnapshots.map((snap) => {
              const bloc = getBloc(snap.blocId);
              return (
                <article
                  key={snap.blocId}
                  className="rounded-xl border border-[#F2EDE4]/10 bg-[#12151D] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: bloc.color }}
                      />
                      <span className="truncate text-[12.5px] font-bold text-[#F2EDE4]">
                        {bloc.name}
                      </span>
                    </div>
                    <span className="shrink-0 rounded bg-[#1A1E29] px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#D4AF37]">
                      {bloc.share}% · {bloc.voterCount}v
                    </span>
                  </div>

                  <div className="rounded-lg border border-[#F2EDE4]/8 bg-[#0E1016] p-2">
                    <div className="mb-0.5 flex items-center gap-1 font-mono-tabular text-[9px] font-bold uppercase text-[#5CA8D6]">
                      <Eye className="h-3 w-3" />
                      Public Screening Buzz
                    </div>
                    <p className="text-[11.5px] leading-snug text-[#C7CDD8]">
                      “{snap.publicBuzz}”
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#D4AF37]/22 bg-[#D4AF37]/6 p-2">
                    <div className="mb-0.5 flex items-center gap-1 font-mono-tabular text-[9px] font-bold uppercase text-[#D4AF37]">
                      <EyeOff className="h-3 w-3" />
                      Private Secret Ballot (KPMG Firewall)
                    </div>
                    <p className="text-[11.5px] leading-snug text-[#F4EBD2]">
                      “{snap.privateSecretBallot}”
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* === TAB 4: DIFF (v1.0 -> v1.1 -> v1.2 N=100 CALIBRATION SCORECARD) === */}
        {activeTab === 'diff' && (
          <div className="space-y-3 pb-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-[#3EC996]/30 bg-[#12161E] p-3">
                <div className="font-mono-tabular text-[9.5px] uppercase text-[#8E95A4]">
                  Overall MAE vs Kalshi
                </div>
                <div className="mt-1 font-mono-tabular text-[18px] font-bold text-[#3EC996]">
                  {sweepV12?.calibration?.overall?.maeVsKalshi.toFixed(2)}pp
                </div>
                <div className="font-mono-tabular text-[10px] text-[#7E8594]">
                  {sweepV10?.calibration?.overall?.maeVsKalshi.toFixed(2)} →{' '}
                  {sweepV11?.calibration?.overall?.maeVsKalshi.toFixed(2)} →{' '}
                  {sweepV12?.calibration?.overall?.maeVsKalshi.toFixed(2)}
                </div>
              </div>

              <div className="rounded-xl border border-[#D4AF37]/30 bg-[#12161E] p-3">
                <div className="font-mono-tabular text-[9.5px] uppercase text-[#8E95A4]">
                  Brier Distance (N=100)
                </div>
                <div className="mt-1 font-mono-tabular text-[18px] font-bold text-[#F8E7B2]">
                  {sweepV12?.calibration?.overall?.brierVsKalshi.toFixed(4)}
                </div>
                <div className="font-mono-tabular text-[10px] text-[#7E8594]">
                  {sweepV10?.calibration?.overall?.brierVsKalshi.toFixed(4)} →{' '}
                  {sweepV11?.calibration?.overall?.brierVsKalshi.toFixed(4)} →{' '}
                  {sweepV12?.calibration?.overall?.brierVsKalshi.toFixed(4)}
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#F2EDE4]/10 bg-[#12151D]">
              <div className="grid grid-cols-[1fr_42px_42px_48px_46px] gap-1 border-b border-[#F2EDE4]/10 bg-[#171B24] px-3 py-2 font-mono-tabular text-[9.5px] font-bold uppercase text-[#8E95A4]">
                <span>Contender</span>
                <span className="text-right">v1.0</span>
                <span className="text-right">v1.1</span>
                <span className="text-right text-[#F8E7B2]">v1.2</span>
                <span className="text-right">Kalshi</span>
              </div>
              <div className="divide-y divide-[#F2EDE4]/6">
                {diffRows.map((row) => (
                  <div
                    key={`${row.catShort}-${row.nomName}`}
                    className="grid grid-cols-[1fr_42px_42px_48px_46px] items-center gap-1 px-3 py-2 font-mono-tabular text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-sans text-[11.5px] font-semibold text-[#F2EDE4]">
                        {row.nomName}
                      </div>
                      <div className="truncate text-[9.5px] text-[#7E8594]">{row.catShort}</div>
                    </div>
                    <span className="text-right text-[#7E8594]">{row.p10.toFixed(0)}%</span>
                    <span className="text-right text-[#9AA1B0]">{row.p11.toFixed(0)}%</span>
                    <span className="text-right font-bold text-[#F8E7B2]">
                      {row.p12.toFixed(0)}%
                    </span>
                    <span className="text-right text-[#A8AEBC]">{row.kalshi}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* FIXED TRADING-APP BOTTOM TAB BAR */}
      <nav
        aria-label="Mobile navigation"
        className="shrink-0 grid grid-cols-4 border-t border-[#F2EDE4]/10 bg-[#0E1016]/98 px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {(
          [
            { id: 'markets', label: 'Markets', icon: TrendingUp },
            { id: 'swarm', label: 'Swarm', icon: Activity },
            { id: 'tape', label: 'Ballots', icon: Sparkles },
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
                active ? 'text-[#D4AF37]' : 'text-[#838A9A]'
              }`}
            >
              <Icon className="h-4.5 w-4.5" />
              <span className="font-mono-tabular text-[10px] font-semibold">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* ALL-7 MARKETS WATCHLIST SHEET (Zero Horizontal Scrolling) */}
      {isMarketPickerOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-xs"
          onClick={() => setIsMarketPickerOpen(false)}
        >
          <div
            className="max-h-[82dvh] overflow-y-auto rounded-t-2xl border-t border-[#D4AF37]/35 bg-[#101218] px-3.5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2.5 flex items-center justify-between">
              <div>
                <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#D4AF37]">
                  All 7 Golden Globe Markets
                </div>
                <div className="text-[11px] text-[#8E95A4]">
                  Tap any category to switch live swarm & contracts
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMarketPickerOpen(false)}
                aria-label="Close market picker"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#F2EDE4]/12 bg-[#171B24] text-[#B8BECB]"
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
                const topNom = [...cat.nominees].sort(
                  (a, b) => (catProbs[b.id] ?? 0) - (catProbs[a.id] ?? 0)
                )[0];
                const topPct = catProbs[topNom.id] ?? 0;
                const delta = Number((topPct - topNom.kalshi).toFixed(1));

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat.id);
                      setExpandedNomId(null);
                      setIsMarketPickerOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                      active
                        ? 'border-[#D4AF37]/70 bg-[#D4AF37]/14'
                        : 'border-[#F2EDE4]/10 bg-[#141720]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-mono-tabular text-[9.5px] uppercase text-[#8E95A4]">
                        {cat.shortName}
                      </div>
                      <div className="truncate text-[13px] font-bold text-[#F2EDE4]">
                        {topNom.name}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <div className="text-right font-mono-tabular">
                        <div className="text-[10px] text-[#8E95A4]">Kalshi {topNom.kalshi}¢</div>
                        <div
                          className={`text-[10.5px] font-bold ${
                            delta >= 0 ? 'text-[#3EC996]' : 'text-[#E56B6F]'
                          }`}
                        >
                          {delta >= 0 ? '+' : ''}
                          {delta.toFixed(1)}pp
                        </div>
                      </div>
                      <div className="min-w-[50px] rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/18 px-2 py-1 text-center font-mono-tabular text-[12.5px] font-bold text-[#F8E7B2]">
                        {topPct.toFixed(0)}¢
                      </div>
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
