import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { GLOBES_DATA, getBloc, getCategory } from '../data/globes2027';
import {
  NEWS_SHOCK_OPTIONS,
  computeClusterLayout,
  type NomineeClusterNode,
} from '../sim/engine';
import type {
  BlocId,
  CategoryId,
  NewsShockId,
  ReplaySeed,
  SyntheticVoter,
} from '../sim/types';

interface SwarmCanvasProps {
  replay: ReplaySeed;
  voters: SyntheticVoter[];
  categoryId: CategoryId;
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
  onTriggerLiveRerun: () => void;
  newsShock: NewsShockId;
  onNewsShockChange: (shock: NewsShockId) => void;
}

export const SwarmCanvas: React.FC<SwarmCanvasProps> = ({
  replay,
  voters,
  categoryId,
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
  onTriggerLiveRerun,
  newsShock,
  onNewsShockChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const votersRef = useRef<SyntheticVoter[]>(voters);
  const clustersRef = useRef<NomineeClusterNode[]>([]);
  const [size, setSize] = useState({ width: 1120, height: 960 });
  const [hoveredBloc, setHoveredBloc] = useState<BlocId | null>(null);
  const [selectedVoterId, setSelectedVoterId] = useState<string | null>(null);
  const [selectedBlocId, setSelectedBlocId] = useState<BlocId | null>(null);

  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];
  const category = getCategory(categoryId);
  const currentShares = currentRound.categoryShares[categoryId];

  // Keep voter physics positions smooth across round updates
  useEffect(() => {
    const prevById = new Map(votersRef.current.map((v) => [v.id, v]));
    votersRef.current = voters.map((v) => {
      const prev = prevById.get(v.id);
      if (prev) {
        return {
          ...v,
          x: prev.x,
          y: prev.y,
          vx: prev.vx,
          vy: prev.vy,
          phaseOffset: prev.phaseOffset,
        };
      }
      return v;
    });
  }, [voters]);

  // Measure container cleanly with ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 100 && rect.height > 100) {
        setSize({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clusters = useMemo(
    () => computeClusterLayout(categoryId, currentShares, size.width, size.height),
    [categoryId, currentShares, size.width, size.height]
  );

  useEffect(() => {
    clustersRef.current = clusters;
  }, [clusters]);

  // Main 60fps HTML5 Canvas animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let time = 0;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(size.width * dpr);
    canvas.height = Math.floor(size.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const draw = () => {
      time += 0.016 * playbackSpeed;
      const W = size.width;
      const H = size.height;

      // Rich obsidian radial studio backdrop (subtle warmth, no grid clichés)
      const bgGrad = ctx.createRadialGradient(W * 0.48, H * 0.46, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      bgGrad.addColorStop(0, '#141720');
      bgGrad.addColorStop(0.58, '#0E1016');
      bgGrad.addColorStop(1, '#090A0D');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      const activeClusters = clustersRef.current;
      const clusterByNomId = new Map(activeClusters.map((c) => [c.nomineeId, c]));

      // Subtle connecting lines between top 2 contenders to emphasize head-to-head race tension
      if (activeClusters.length >= 2) {
        const c1 = activeClusters[0];
        const c2 = activeClusters[1];
        ctx.save();
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.14)';
        ctx.setLineDash([4, 6]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(c1.x, c1.y);
        ctx.lineTo(c2.x, c2.y);
        ctx.stroke();
        ctx.restore();
      }

      // Draw nominee orbital clusters
      for (const c of activeClusters) {
        const pulse = Math.sin(time * 1.4 + c.x * 0.01) * 2.2;
        const r = c.targetRadius + pulse;

        // Soft ambient aura
        const aura = ctx.createRadialGradient(c.x, c.y, r * 0.15, c.x, c.y, r * 1.65);
        if (c.isLeader) {
          aura.addColorStop(0, 'rgba(212, 175, 55, 0.18)');
          aura.addColorStop(0.6, 'rgba(212, 175, 55, 0.05)');
          aura.addColorStop(1, 'rgba(212, 175, 55, 0)');
        } else {
          aura.addColorStop(0, 'rgba(242, 237, 228, 0.08)');
          aura.addColorStop(0.65, 'rgba(242, 237, 228, 0.02)');
          aura.addColorStop(1, 'rgba(242, 237, 228, 0)');
        }
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(c.x, c.y, r * 1.65, 0, Math.PI * 2);
        ctx.fill();

        // Outer ring
        ctx.strokeStyle = c.isLeader
          ? 'rgba(212, 175, 55, 0.42)'
          : 'rgba(242, 237, 228, 0.14)';
        ctx.lineWidth = c.isLeader ? 1.5 : 1;
        ctx.beginPath();
        ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
        ctx.stroke();

        // Inner core fill
        ctx.fillStyle = c.isLeader
          ? 'rgba(22, 20, 16, 0.72)'
          : 'rgba(15, 17, 23, 0.68)';
        ctx.beginPath();
        ctx.arc(c.x, c.y, r * 0.46, 0, Math.PI * 2);
        ctx.fill();
      }

      // Physics update + render all 200 synthetic voter particles
      const activeVoters = votersRef.current;
      const highlightBloc = hoveredBloc || selectedBlocId;

      for (let i = 0; i < activeVoters.length; i++) {
        const v = activeVoters[i];
        const pickId = v.currentBallot[categoryId];
        const targetCluster = clusterByNomId.get(pickId) ?? activeClusters[0];
        if (!targetCluster) continue;

        const conviction = v.conviction[categoryId] ?? 0.6;
        // High-conviction voters orbit tightly near the cluster core; undecided voters orbit wider
        const orbitAngle = time * (0.42 + (i % 5) * 0.07) + v.phaseOffset;
        const ringBand = targetCluster.targetRadius * (0.58 + (1 - conviction) * 0.78);
        const jitterR = Math.sin(time * 1.1 + v.phaseOffset * 3) * 4.5;
        const tx = targetCluster.x + Math.cos(orbitAngle) * (ringBand + jitterR);
        const ty = targetCluster.y + Math.sin(orbitAngle) * (ringBand + jitterR);

        // Smooth spring integration
        const ax = (tx - v.x) * 0.055;
        const ay = (ty - v.y) * 0.055;
        v.vx = (v.vx + ax) * 0.84;
        v.vy = (v.vy + ay) * 0.84;
        v.x += v.vx;
        v.y += v.vy;

        const speed = Math.hypot(v.vx, v.vy);
        const isSelected = v.id === selectedVoterId;
        const isDimmed = Boolean(highlightBloc && v.blocId !== highlightBloc && !isSelected);

        // Motion trail when a voter shifts across clusters between rounds
        if (speed > 1.35 && !isDimmed) {
          ctx.strokeStyle = v.blocColor + '55';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(v.x, v.y);
          ctx.lineTo(v.x - v.vx * 3.8, v.y - v.vy * 3.8);
          ctx.stroke();
        }

        // Particle dot
        ctx.save();
        ctx.globalAlpha = isDimmed ? 0.16 : isSelected ? 1 : 0.92;
        ctx.fillStyle = v.blocColor;
        ctx.beginPath();
        ctx.arc(v.x, v.y, isSelected ? v.radius + 2.4 : v.radius, 0, Math.PI * 2);
        ctx.fill();

        if (isSelected) {
          ctx.strokeStyle = '#F2EDE4';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(v.x, v.y, v.radius + 5.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw crisp editorial labels on top of clusters so text is never obscured
      for (const c of activeClusters) {
        const labelY = c.y + c.targetRadius + 18;
        ctx.save();
        ctx.textAlign = 'center';

        // Percentage badge inside cluster core
        ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = c.isLeader ? '#F2D57E' : '#F2EDE4';
        ctx.fillText(`${c.sharePct.toFixed(0)}%`, c.x, c.y + 4);

        // Nominee title pill below cluster
        ctx.font = c.isLeader
          ? '700 13px Inter, -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif'
          : '600 12px Inter, -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
        const titleText = c.name.length > 24 ? c.name.slice(0, 22) + '…' : c.name;
        const textW = ctx.measureText(titleText).width;
        const pillW = Math.max(textW + 18, 96);
        const pillH = 34;

        ctx.fillStyle = 'rgba(11, 12, 15, 0.84)';
        ctx.beginPath();
        ctx.roundRect(c.x - pillW / 2, labelY - 12, pillW, pillH, 6);
        ctx.fill();
        ctx.strokeStyle = c.isLeader
          ? 'rgba(212, 175, 55, 0.35)'
          : 'rgba(242, 237, 228, 0.12)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = c.isLeader ? '#F8E7B2' : '#F2EDE4';
        ctx.fillText(titleText, c.x, labelY + 2);

        // Subtitle: Kalshi benchmark
        ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = '#939AA8';
        const sub =
          c.polymarketPct !== null
            ? `Kalshi ${c.kalshiPct}% · Poly ${c.polymarketPct}%`
            : `Kalshi ${c.kalshiPct}%`;
        ctx.fillText(sub, c.x, labelY + 16);
        ctx.restore();
      }

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [size, categoryId, hoveredBloc, selectedBlocId, selectedVoterId, playbackSpeed]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    let closest: SyntheticVoter | null = null;
    let bestDist = 24;
    for (const v of votersRef.current) {
      const d = Math.hypot(v.x - mx, v.y - my);
      if (d < bestDist) {
        bestDist = d;
        closest = v;
      }
    }

    if (closest) {
      setSelectedVoterId(closest.id);
      setSelectedBlocId(closest.blocId);
    } else {
      setSelectedVoterId(null);
      setSelectedBlocId(null);
    }
  };

  const selectedVoter = useMemo(() => {
    if (selectedVoterId) {
      return voters.find((v) => v.id === selectedVoterId) ?? null;
    }
    if (selectedBlocId) {
      return voters.find((v) => v.blocId === selectedBlocId) ?? null;
    }
    return null;
  }, [selectedVoterId, selectedBlocId, voters]);

  const selectedBloc = selectedVoter ? getBloc(selectedVoter.blocId) : null;
  const selectedBlocSnap = selectedVoter
    ? currentRound.blocSnapshots.find((s) => s.blocId === selectedVoter.blocId) ?? null
    : null;
  const selectedPickNom = selectedVoter
    ? category.nominees.find((n) => n.id === selectedVoter.currentBallot[categoryId]) ?? null
    : null;

  const displayedCost =
    mode === 'replay' ? 0 : replay.tokenUsage.estimatedCostUsd;

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[#0B0C0F] select-none"
    >
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        className="block h-full w-full cursor-crosshair"
        aria-label="Interactive 84th Golden Globes multi-agent voter swarm canvas"
      />

      {/* TOP-LEFT MANDATORY LIVE HUD (Model, Voter Count, Round/Phase, Cost, REPLAY $0 / LIVE API Pill) */}
      <div className="pointer-events-auto absolute top-4 left-4 z-20 flex items-center gap-2 rounded-lg border border-[#F2EDE4]/12 bg-[#0D0F14]/88 px-3 py-2 backdrop-blur-md">
        <div className="flex items-center gap-2 pr-2 border-r border-[#F2EDE4]/10">
          <span className="h-2 w-2 rounded-full bg-[#D4AF37]" />
          <span className="font-mono-tabular text-[11px] font-semibold tracking-wide text-[#F2D57E]">
            v1.2 · {mode === 'replay' ? `${replay.model} (replay)` : replay.model}
          </span>
        </div>

        <div className="flex items-center gap-1.5 pr-2 border-r border-[#F2EDE4]/10 text-[11px] text-[#C8C3B8]">
          <Users className="h-3.5 w-3.5 text-[#D4AF37]" />
          <span className="font-mono-tabular font-medium">
            {replay.voterCount} voters · 9 blocs
          </span>
        </div>

        <div className="flex items-center gap-1.5 pr-2 border-r border-[#F2EDE4]/10 text-[11px] text-[#F2EDE4]">
          <span className="font-mono-tabular text-[#D4AF37]">
            R{currentRound.roundNumber}/4
          </span>
          <span className="font-medium">{currentRound.phaseName}</span>
          <span className="text-[#939AA8]">({currentRound.dateLabel})</span>
        </div>

        <div className="flex items-center gap-1.5 pr-2 border-r border-[#F2EDE4]/10 text-[11px]">
          <span className="text-[#939AA8]">API Cost</span>
          <span className="font-mono-tabular font-semibold text-[#3EC996]">
            ${displayedCost.toFixed(4)}
          </span>
        </div>

        {/* Clickable REPLAY $0 / LIVE API Toggle Pill */}
        <button
          id="mode-toggle-pill"
          type="button"
          onClick={onToggleMode}
          disabled={isLiveLoading}
          className="flex items-center gap-1.5 rounded-md border border-[#D4AF37]/35 bg-[#181B24] px-2.5 py-1 font-mono-tabular text-[11px] font-semibold tracking-wide transition hover:border-[#D4AF37]/70 hover:bg-[#1F2330] disabled:opacity-60 cursor-pointer"
          title="Switch between pre-baked $0.00 frontier replay and live Gemini 3.5 Flash-Lite API simulation"
        >
          {mode === 'replay' ? (
            <>
              <Sparkles className="h-3 w-3 text-[#3EC996]" />
              <span className="text-[#3EC996]">REPLAY $0</span>
              <span className="text-[#939AA8]">/</span>
              <span className="text-[#939AA8]">LIVE API</span>
            </>
          ) : (
            <>
              <Radio className={`h-3 w-3 ${isLiveLoading ? 'animate-spin text-[#D4AF37]' : 'text-[#E56B6F]'}`} />
              <span className="text-[#939AA8]">REPLAY $0</span>
              <span className="text-[#939AA8]">/</span>
              <span className="text-[#F2D57E]">
                {isLiveLoading ? 'RUNNING…' : 'LIVE API'}
              </span>
            </>
          )}
        </button>

        {mode === 'live' && !isLiveLoading && (
          <button
            type="button"
            onClick={onTriggerLiveRerun}
            className="flex items-center gap-1 rounded-md border border-[#F2EDE4]/12 bg-[#141720] px-2 py-1 text-[10px] font-medium text-[#C8C3B8] hover:border-[#D4AF37]/40 hover:text-[#F2EDE4] cursor-pointer"
            title="Run a fresh live Gemini 3.5 Flash-Lite seed"
          >
            <RotateCcw className="h-3 w-3" />
            New Seed
          </button>
        )}
      </div>

      {/* Live API status / error notice if applicable */}
      {liveError && (
        <div
          role="alert"
          className="absolute top-[60px] left-4 z-30 max-w-md rounded-md border border-[#E56B6F]/40 bg-[#1B1214]/95 px-3 py-2 text-xs text-[#F4B6B8]"
        >
          {liveError}
        </div>
      )}

      {/* CLICKABLE GOD'S-EYE VOTER / BLOC INSPECTOR TOOLTIP (Information Asymmetry View) */}
      {selectedVoter && selectedBloc && selectedBlocSnap ? (
        <div className="pointer-events-auto absolute top-[62px] right-4 z-30 w-[348px] rounded-xl border border-[#D4AF37]/30 bg-[#101219]/95 p-3.5 shadow-2xl backdrop-blur-lg">
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#F2EDE4]/10">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: selectedBloc.color }}
                />
                <span className="text-xs font-semibold text-[#F2EDE4]">
                  {selectedVoter.handle}
                </span>
                <span className="font-mono-tabular text-[10px] text-[#939AA8] truncate max-w-[140px]">
                  ({selectedVoter.outletRegion})
                </span>
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[#D4AF37]">
                {selectedBloc.name} · {selectedBloc.share}% of Electorate
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedVoterId(null);
                setSelectedBlocId(null);
              }}
              className="rounded p-1 text-[#939AA8] hover:bg-[#F2EDE4]/10 hover:text-[#F2EDE4] cursor-pointer"
              aria-label="Close voter inspector"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {selectedPickNom && (
            <div className="mt-2.5 flex items-center justify-between rounded-md bg-[#171A23] px-2.5 py-1.5">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#939AA8]">
                  Current Ballot ({category.shortName})
                </div>
                <div className="text-xs font-semibold text-[#F8E7B2]">
                  {selectedPickNom.name}{' '}
                  {selectedPickNom.film !== selectedPickNom.name && (
                    <span className="font-normal text-[#939AA8]">
                      ({selectedPickNom.film})
                    </span>
                  )}
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono-tabular text-xs font-semibold text-[#3EC996]">
                  {Math.round((selectedVoter.conviction[categoryId] ?? 0.65) * 100)}%
                </div>
                <div className="text-[9px] uppercase tracking-wider text-[#939AA8]">
                  Conviction
                </div>
              </div>
            </div>
          )}

          {/* Public Chatter (Visible to Peers) */}
          <div className="mt-2.5 rounded-md border border-[#F2EDE4]/10 bg-[#141720] p-2.5">
            <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#939AA8]">
              <Eye className="h-3 w-3 text-[#5CA8D6]" />
              Public Screening Buzz (Shared w/ Peers)
            </div>
            <p className="text-xs leading-relaxed text-[#E2DDD3]">
              “{selectedBlocSnap.publicBuzz}”
            </p>
          </div>

          {/* Private Secret Ballot (Observer-Only Hidden State) */}
          <div className="mt-2 rounded-md border border-[#D4AF37]/30 bg-[#1A1610] p-2.5">
            <div className="mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#F2D57E]">
                <Lock className="h-3 w-3 text-[#D4AF37]" />
                Private Secret Ballot (God’s-Eye Only)
              </span>
              <span className="flex items-center gap-1 font-mono-tabular text-[9px] text-[#D4AF37]/80">
                <EyeOff className="h-2.5 w-2.5" />
                Hidden from peers
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#F8E7B2]">
              “{selectedBlocSnap.privateSecretBallot}”
            </p>
          </div>

          {/* Screener completion indicators for active category */}
          <div className="mt-2.5 flex flex-wrap gap-1">
            {category.nominees.map((nom) => {
              const watched = Boolean(selectedVoter.seenFilms[nom.film]);
              return (
                <span
                  key={nom.id}
                  className={`rounded px-1.5 py-0.5 font-mono-tabular text-[9px] ${
                    watched
                      ? 'bg-[#3EC996]/12 text-[#3EC996]'
                      : 'bg-[#E56B6F]/12 text-[#E56B6F]/90'
                  }`}
                >
                  {watched ? '✓' : '×'} {nom.film}
                </span>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="pointer-events-none absolute top-[62px] left-4 z-10 rounded-md border border-[#F2EDE4]/8 bg-[#0D0F14]/72 px-2.5 py-1.5 text-[11px] text-[#939AA8] backdrop-blur-sm">
          Click any voter dot or regional bloc chip to inspect <span className="text-[#F2EDE4]">Public Buzz</span> vs. <span className="text-[#F2D57E]">Private Secret Ballot</span>
        </div>
      )}

      {/* BOTTOM OVERLAY: Newsroom Headline + Round Playback Controls + 9-Bloc Legend */}
      <div className="pointer-events-auto absolute bottom-3 left-4 right-4 z-20 flex flex-col gap-2">
        {/* Round headline + playback bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F2EDE4]/10 bg-[#0D0F14]/88 px-3 py-2 backdrop-blur-md">
          <div className="min-w-0 flex-1 pr-2">
            <div className="flex items-center gap-2">
              <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#D4AF37]">
                {currentRound.dateLabel}
              </span>
              <span className="truncate text-xs font-medium text-[#F2EDE4]">
                {currentRound.headline}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Compact Inject Dec 26-Jan 1 News Shock Control (triggers before R3) */}
            <label
              htmlFor="news-shock-select"
              className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition ${
                newsShock !== 'NONE'
                  ? 'border-[#D4AF37]/70 bg-[#211C12] text-[#F8E7B2]'
                  : 'border-[#F2EDE4]/14 bg-[#141720] text-[#C8C3B8] hover:border-[#D4AF37]/40'
              }`}
              title="Inject a Dec 26–Jan 1 late-breaking news shock before Round 3"
            >
              <Zap
                className={`h-3 w-3 shrink-0 ${
                  newsShock !== 'NONE' ? 'text-[#F2D57E]' : 'text-[#D4AF37]'
                }`}
              />
              <span className="hidden xl:inline font-mono-tabular text-[10px] uppercase tracking-wider text-[#939AA8]">
                Shock:
              </span>
              <select
                id="news-shock-select"
                value={newsShock}
                disabled={isLiveLoading}
                onChange={(e) => onNewsShockChange(e.target.value as NewsShockId)}
                className="bg-transparent font-medium text-[11px] text-[#F2EDE4] focus:outline-none cursor-pointer pr-1"
                aria-label="Inject Dec 26 to Jan 1 News Shock"
              >
                {NEWS_SHOCK_OPTIONS.map((opt) => (
                  <option
                    key={opt.id}
                    value={opt.id}
                    className="bg-[#101218] text-[#F2EDE4]"
                  >
                    {opt.shortLabel}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={onTogglePlay}
              className="flex items-center gap-1 rounded-md border border-[#D4AF37]/30 bg-[#171A23] px-2.5 py-1 text-[11px] font-semibold text-[#F2D57E] hover:bg-[#1E222E] cursor-pointer"
              aria-label={isPlaying ? 'Pause simulation playback' : 'Play simulation playback'}
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>

            <button
              type="button"
              onClick={onCycleSpeed}
              className="rounded-md border border-[#F2EDE4]/12 bg-[#141720] px-2 py-1 font-mono-tabular text-[11px] font-semibold text-[#C8C3B8] hover:border-[#D4AF37]/40 hover:text-[#F2EDE4] cursor-pointer"
              title="Cycle playback speed"
            >
              {playbackSpeed}x
            </button>

            <div className="ml-1 flex items-center gap-1">
              {replay.rounds.map((r, idx) => (
                <button
                  key={r.roundNumber}
                  type="button"
                  onClick={() => onRoundChange(idx)}
                  className={`rounded px-2 py-1 font-mono-tabular text-[10px] font-semibold transition cursor-pointer ${
                    idx === roundIndex
                      ? 'bg-[#D4AF37] text-[#0B0C0F]'
                      : 'bg-[#171A23] text-[#939AA8] hover:text-[#F2EDE4]'
                  }`}
                >
                  R{r.roundNumber}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 9 International Journalist Blocs Legend */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#F2EDE4]/8 bg-[#0D0F14]/82 px-2.5 py-1.5 backdrop-blur-md">
          {GLOBES_DATA.blocs.map((b) => {
            const active = selectedBlocId === b.id || hoveredBloc === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onMouseEnter={() => setHoveredBloc(b.id)}
                onMouseLeave={() => setHoveredBloc(null)}
                onClick={() => {
                  setSelectedVoterId(null);
                  setSelectedBlocId((prev) => (prev === b.id ? null : b.id));
                }}
                className={`flex items-center gap-1.5 rounded px-2 py-0.5 text-[10px] transition cursor-pointer ${
                  active
                    ? 'bg-[#F2EDE4]/14 text-[#F2EDE4]'
                    : 'text-[#A6ACB9] hover:bg-[#F2EDE4]/8 hover:text-[#F2EDE4]'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: b.color }}
                />
                <span className="font-medium">{b.shortName}</span>
                <span className="font-mono-tabular text-[9px] text-[#7D8494]">
                  {b.share}%
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
