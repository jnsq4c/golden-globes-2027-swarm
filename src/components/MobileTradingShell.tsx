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
  Info,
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
import type { SeasonViewId } from '../data/seasonLedger';
import { NEWS_SHOCK_OPTIONS } from '../sim/engine';
import type {
  BlocId,
  CategoryId,
  NewsShockId,
  ReplaySeed,
  ScenarioId,
  SweepBenchmark,
  SyntheticVoter,
} from '../sim/types';
import { InfoTooltip } from './InfoTooltip';
import { LiveApiKeyPopover } from './LiveApiKeyPopover';
import { RoundsExplainerPopover } from './RoundsExplainerPopover';
import { ScaffoldEventView } from './ScaffoldEventView';
import { SeasonScoreboard } from './SeasonScoreboard';

type MobileTab = 'results' | 'swarm' | 'precincts' | 'diff';

const GALA_CANDIDATE_COLORS = [
  '#E5B94E', // #1 Frontrunner — Burnished Gold
  '#D9465F', // #2 Challenger — Velvet Rose
  '#8C7263', // #3 — Muted Bronze-Taupe
  '#2E8B6E', // #4 — Deep Gala Emerald
  '#C97A34', // #5 — Warm Copper Amber
  '#D46A5E', // #6 — Terracotta Coral
];

const COMPACT_BLOC_LABELS: Record<BlocId, string> = {
  BLOC_01: 'LatAm',
  BLOC_02: 'Europe',
  BLOC_03: 'Legacy HFPA',
  BLOC_04: 'Asia-Pac',
  BLOC_05: 'UK',
  BLOC_06: 'Nordic',
  BLOC_07: 'MENA',
  BLOC_08: 'Pop Beat',
  BLOC_09: 'US Indie',
};

const SCENARIO_DISPLAY_LABELS: Record<ScenarioId, string> = {
  'baseline-consensus': 'Baseline',
  'heavy-precursor-momentum': 'Critics Surge',
  'international-bloc-split': "Int'l Split",
  'star-power-fyc-surge': 'FYC Star Blitz',
};

const MOBILE_SEASON_TABS: Array<{
  id: SeasonViewId;
  label: string;
  sealed?: boolean;
}> = [
  { id: 'golden-globes-2027', label: 'Globes', sealed: true },
  { id: 'oscar-noms-2027', label: 'Oscar Noms' },
  { id: 'grammys-2027', label: 'Grammys', sealed: true },
  { id: 'season-scoreboard', label: 'Scoreboard' },
];

function getRaceCall(topPct: number) {
  if (topPct >= 85) {
    return {
      shortLabel: 'SOLID',
      projected: true,
      badgeClass: 'border-[#10B981]/40 bg-[#10B981]/15 text-[#34D399]',
    };
  }
  if (topPct >= 60) {
    return {
      shortLabel: 'LIKELY',
      projected: false,
      badgeClass: 'border-[#E5B94E]/45 bg-[#382B14] text-[#F6D87A]',
    };
  }
  return {
    shortLabel: 'TOSS-UP',
    projected: false,
    badgeClass: 'border-[#F87171]/40 bg-[#3B1319] text-[#FCA5A5]',
  };
}

function getMobileMastheadLabel(view: SeasonViewId): string {
  switch (view) {
    case 'oscar-noms-2027':
      return '99th Oscar Noms';
    case 'grammys-2027':
      return '69th Grammys';
    case 'season-scoreboard':
      return '2027 Scoreboard';
    default:
      return '84th Globes';
  }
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
  liveToast: string | null;
  onDismissToast: () => void;
  byokKey: string;
  isByokOpen: boolean;
  byokNotice: string | null;
  onCloseByok: () => void;
  onSubmitByokKey: (apiKey: string) => void;
  onClearByokKey: () => void;
  onToggleMode: () => void;
  newsShock: NewsShockId;
  onNewsShockChange: (shock: NewsShockId) => void;
  activeView?: SeasonViewId;
  onSelectView?: (view: SeasonViewId) => void;
}

interface MobileGalaCluster {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
  count: number;
  pct: number;
  glowInner: string;
  coreFill: string;
  ringStroke: string;
  dotCore: string;
  subTextColor: string;
}

/** Obsidian-Bronze Dark Gala 200-voter constellation canvas for mobile (zero label collisions) */
const MobileSwarmViewport: React.FC<{
  voters: SyntheticVoter[];
  categoryId: CategoryId;
  topFirstId: string;
  topFirstName: string;
  topSecondId: string | null;
  topSecondName: string | null;
  compact?: boolean;
  highlightedBlocId?: BlocId | null;
  onTapBloc?: (blocId: BlocId) => void;
}> = ({
  voters,
  categoryId,
  topFirstId,
  topFirstName,
  topSecondId,
  topSecondName,
  compact = false,
  highlightedBlocId = null,
  onTapBloc,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const votersRef = useRef<SyntheticVoter[]>(voters);
  const [dims, setDims] = useState({ width: 356, height: compact ? 168 : 290 });

  useEffect(() => {
    const prevById = new Map(votersRef.current.map((v) => [v.id, v]));
    votersRef.current = voters.map((v, i) => {
      const prev = prevById.get(v.id);
      if (prev) return { ...v, x: prev.x, y: prev.y, vx: prev.vx, vy: prev.vy };
      const angle = (i * 137.5 * Math.PI) / 180;
      return {
        ...v,
        x: dims.width * 0.5 + Math.cos(angle) * 60,
        y: dims.height * 0.5 + Math.sin(angle) * 40,
        vx: 0,
        vy: 0,
      };
    });
  }, [voters, dims.width, dims.height]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(260, Math.floor(entry.contentRect.width));
        const h = Math.max(compact ? 160 : 240, Math.floor(entry.contentRect.height));
        setDims({ width: w, height: h });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [compact]);

  const clusters = useMemo<MobileGalaCluster[]>(() => {
    let c1 = 0;
    let c2 = 0;
    let cOther = 0;
    for (const v of voters) {
      const pick = v.currentBallot[categoryId];
      if (pick === topFirstId) c1++;
      else if (topSecondId && pick === topSecondId) c2++;
      else cOther++;
    }
    const total = voters.length || 200;
    const p1 = Math.round((c1 / total) * 100);
    const p2 = Math.round((c2 / total) * 100);
    const pO = Math.max(0, 100 - p1 - p2);

    const r1 = compact ? 36 : 44;
    const r2 = compact ? 32 : 40;
    const rO = compact ? 26 : 32;

    const list: MobileGalaCluster[] = [
      {
        id: topFirstId,
        label: topFirstName,
        x: dims.width * (cOther > 0 ? 0.25 : 0.30),
        y: dims.height * (cOther > 0 ? (compact ? 0.44 : 0.38) : 0.50),
        radius: r1,
        count: c1,
        pct: p1,
        glowInner: 'rgba(229, 185, 78, 0.28)',
        coreFill: 'rgba(46, 34, 15, 0.88)',
        ringStroke: 'rgba(246, 216, 122, 0.85)',
        dotCore: '#F6D87A',
        subTextColor: '#F6D87A',
      },
    ];

    if (topSecondId && topSecondName) {
      list.push({
        id: topSecondId,
        label: topSecondName,
        x: dims.width * (cOther > 0 ? 0.75 : 0.70),
        y: dims.height * (cOther > 0 ? (compact ? 0.44 : 0.44) : 0.50),
        radius: r2,
        count: c2,
        pct: p2,
        glowInner: 'rgba(166, 36, 58, 0.34)',
        coreFill: 'rgba(56, 15, 24, 0.88)',
        ringStroke: 'rgba(217, 70, 95, 0.82)',
        dotCore: '#E8556D',
        subTextColor: '#F5B8C2',
      });
    }

    if (cOther > 0) {
      list.push({
        id: '__others__',
        label: 'Others',
        x: dims.width * 0.50,
        y: dims.height * (compact ? 0.74 : 0.76),
        radius: rO,
        count: cOther,
        pct: pO,
        glowInner: 'rgba(168, 146, 122, 0.22)',
        coreFill: 'rgba(38, 31, 25, 0.90)',
        ringStroke: 'rgba(184, 170, 152, 0.55)',
        dotCore: '#C2B19C',
        subTextColor: '#D4C8B8',
      });
    }

    return list;
  }, [voters, categoryId, topFirstId, topFirstName, topSecondId, topSecondName, dims, compact]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = dims.width * dpr;
    canvas.height = dims.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const cFirst = clusters[0];
    const cSecond = clusters[1] ?? cFirst;
    const cOthers = clusters[2] ?? cSecond;
    let frame = 0;
    let rafId = 0;

    const tick = () => {
      if (document.hidden) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      if (!prefersReducedMotion) frame += 1;
      const W = dims.width;
      const H = dims.height;

      ctx.fillStyle = '#16120E';
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = 'rgba(212, 175, 55, 0.08)';
      for (let gx = 12; gx < W; gx += 18) {
        for (let gy = 12; gy < H; gy += 18) {
          ctx.fillRect(gx, gy, 1.1, 1.1);
        }
      }

      for (const cl of clusters) {
        const haloR = cl.radius * 1.7;
        const halo = ctx.createRadialGradient(cl.x, cl.y, cl.radius * 0.3, cl.x, cl.y, haloR);
        halo.addColorStop(0, cl.glowInner);
        halo.addColorStop(1, 'rgba(22, 18, 14, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cl.x, cl.y, haloR, 0, Math.PI * 2);
        ctx.fill();
      }

      const list = votersRef.current;
      const edgePad = 8;
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        const pick = v.currentBallot[categoryId];
        const cl = pick === cFirst.id ? cFirst : pick === cSecond.id ? cSecond : cOthers;

        const dir = i % 2 === 0 ? 1 : -1;
        const angle = i * 2.39996 + (prefersReducedMotion ? 0 : frame * 0.002 * dir);
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const maxRayX =
          cosA > 0.001
            ? (W - edgePad - cl.x) / cosA
            : cosA < -0.001
            ? (edgePad - cl.x) / cosA
            : 9999;
        const maxRayY =
          sinA > 0.001
            ? (H - edgePad - cl.y) / sinA
            : sinA < -0.001
            ? (edgePad - cl.y) / sinA
            : 9999;
        const maxSafeR = Math.max(cl.radius + 6, Math.min(maxRayX, maxRayY));
        const desiredMaxR = Math.min(maxSafeR, cl.radius + (compact ? 22 : 38));
        const minR = Math.min(cl.radius + 7, desiredMaxR);
        const bandT = ((i * 37) % 100) / 100;
        const r = minR + bandT * Math.max(0, desiredMaxR - minR);

        const tx = cl.x + cosA * r;
        const ty = cl.y + sinA * r;
        if (prefersReducedMotion) {
          v.x = tx;
          v.y = ty;
        } else {
          v.vx = (v.vx + (tx - v.x) * 0.05) * 0.82;
          v.vy = (v.vy + (ty - v.y) * 0.05) * 0.82;
          v.x += v.vx;
          v.y += v.vy;
        }

        const dimmed = highlightedBlocId && v.blocId !== highlightedBlocId;
        ctx.beginPath();
        ctx.arc(v.x, v.y, compact ? 1.8 : 2.3, 0, Math.PI * 2);
        ctx.fillStyle = highlightedBlocId ? v.blocColor : cl.dotCore;
        ctx.globalAlpha = dimmed ? 0.14 : 0.9;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const cl of clusters) {
        ctx.beginPath();
        ctx.arc(cl.x, cl.y, cl.radius, 0, Math.PI * 2);
        ctx.fillStyle = cl.coreFill;
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = cl.ringStroke;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#F5EFE6';
        ctx.font = '700 11px "Plus Jakarta Sans", -apple-system, sans-serif';
        const shortLabel = cl.label.length > 11 ? cl.label.slice(0, 10) + '…' : cl.label;
        ctx.fillText(shortLabel, cl.x, cl.y - 3);

        ctx.fillStyle = cl.subTextColor;
        ctx.font = '700 11px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(`${cl.pct}%`, cl.x, cl.y + 12);
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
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
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-[#16120E]">
      <canvas
        ref={canvasRef}
        onClick={handleCanvasTap}
        aria-label="Interactive 200-voter Golden Globes mobile swarm"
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
  liveToast,
  onDismissToast,
  byokKey,
  isByokOpen,
  byokNotice,
  onCloseByok,
  onSubmitByokKey,
  onClearByokKey,
  onToggleMode,
  newsShock,
  onNewsShockChange,
  activeView = 'golden-globes-2027',
  onSelectView,
}) => {
  const [activeTab, setActiveTab] = useState<MobileTab>('results');
  const [expandedNomId, setExpandedNomId] = useState<string | null>(null);
  const [selectedBlocId, setSelectedBlocId] = useState<BlocId>('BLOC_01');
  const [isRaceDrawerOpen, setIsRaceDrawerOpen] = useState<boolean>(false);
  const [isRoundsHelpOpen, setIsRoundsHelpOpen] = useState<boolean>(false);

  const isGlobesView = activeView === 'golden-globes-2027';

  // Close All-7 Races Drawer on Escape
  useEffect(() => {
    if (!isRaceDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsRaceDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isRaceDrawerOpen]);

  const category = getCategory(categoryId);
  const catIdx = GLOBES_DATA.categories.findIndex((c) => c.id === categoryId);
  const handleStepCategory = (delta: number) => {
    const nextIdx = (catIdx + delta + GLOBES_DATA.categories.length) % GLOBES_DATA.categories.length;
    onSelectCategory(GLOBES_DATA.categories[nextIdx].id);
    setExpandedNomId(null);
  };
  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];

  const voterCount = replay.voterCount || 200;
  const trialCount =
    replay.winProbTrials ??
    (newsShock !== 'NONE'
      ? 140
      : scenarioId === 'baseline-consensus' && mode === 'replay'
      ? 100
      : 200);

  // CRITICAL: Gate sweepV12 override on mode === 'replay' so Live API runs render real live odds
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
  const leaderPct = activeWinProbs[leader.id] ?? 0;
  const runnerUpPct = runnerUp ? activeWinProbs[runnerUp.id] ?? 0 : 0;
  const othersPct = Math.max(0, Number((100 - leaderPct - runnerUpPct).toFixed(1)));
  const leadMargin = Number((leaderPct - runnerUpPct).toFixed(1));
  const raceCall = getRaceCall(leaderPct);

  const apiCostLabel =
    mode === 'live'
      ? `$${(replay.tokenUsage?.estimatedCostUsd ?? 0).toFixed(4)}`
      : '$0.0000';

  const activeShockOption =
    NEWS_SHOCK_OPTIONS.find((opt) => opt.id === newsShock) ?? NEWS_SHOCK_OPTIONS[0];
  const activeScenarioConfig =
    GLOBES_DATA.scenarios.find((sc) => sc.id === scenarioId) ?? GLOBES_DATA.scenarios[0];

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
    <div className="relative flex h-[100dvh] w-full flex-col bg-[#120F0C] text-[#F5EFE6]">
      {/* TOP DARK-GALA MOBILE HEADER */}
      <header className="shrink-0 border-b border-[rgba(218,179,98,0.16)] bg-[#191511]/95 px-4 pt-2.5 pb-2.5 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <Award className="h-4 w-4 shrink-0 text-[#E5B94E]" />
            <span className="truncate font-masthead text-[13px] font-bold uppercase tracking-[0.08em] text-[#F6D87A]">
              {getMobileMastheadLabel(activeView)}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {isGlobesView && (
              <button
                id="mobile-rounds-trigger"
                type="button"
                onClick={() => {
                  if (isByokOpen) onCloseByok();
                  setIsRoundsHelpOpen((open) => !open);
                }}
                aria-expanded={isRoundsHelpOpen}
                aria-haspopup="dialog"
                title="What are R1–R4? Tap to view the 4 voting milestones."
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[#E5B94E]/40 bg-[#382B14] px-2.5 py-2 font-mono-tabular tabular-nums text-[11px] font-bold text-[#FFF2C2] active:bg-[#4A381A]"
              >
                <span>
                  R{currentRound.roundNumber}/{replay.rounds.length}
                </span>
                <Info className="h-3 w-3 text-[#E5B94E]" />
              </button>
            )}

            <button
              id="mobile-mode-toggle"
              type="button"
              onClick={() => {
                if (isRoundsHelpOpen) setIsRoundsHelpOpen(false);
                onToggleMode();
              }}
              disabled={isLiveLoading}
              aria-expanded={isByokOpen}
              aria-haspopup="dialog"
              className={`shrink-0 flex min-h-[44px] items-center gap-1.5 rounded-full border px-3 py-2 font-mono-tabular text-[11px] font-bold transition ${
                mode === 'live'
                  ? 'border-[#10B981]/60 bg-[#0D2A20] text-[#34D399]'
                  : 'border-[#E5B94E]/45 bg-[#2C241D] text-[#FFF2C2]'
              }`}
            >
              <Radio
                className={`h-3.5 w-3.5 ${
                  mode === 'live' ? 'text-[#34D399]' : 'text-[#E5B94E]'
                }`}
              />
              {isLiveLoading ? 'LIVE…' : mode === 'live' ? 'LIVE API' : 'REPLAY $0'}
            </button>
          </div>
        </div>

        {/* MANDATORY LIVE HUD TELEMETRY LINE (Full model name + voter count + trials + cost) */}
        <div className="mt-1 flex items-center justify-between gap-2 font-mono-tabular tabular-nums text-[11px] text-[#B8AA98]">
          <span className="truncate">
            {voterCount}v · N={trialCount} · {replay.model}
          </span>
          <span className="shrink-0 font-semibold text-[#F5DF9F]">{apiCostLabel}</span>
        </div>

        {/* 2027 SEASON EVENT SWITCHER (Globes / Oscar Noms / Grammys / Scoreboard) */}
        {onSelectView && (
          <nav
            aria-label="2027 Season Event Switcher"
            className="mt-2 flex items-center gap-1 rounded-xl border border-[rgba(218,179,98,0.18)] bg-[#120F0C] p-1"
          >
            {MOBILE_SEASON_TABS.map((tab) => {
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    onSelectView(tab.id);
                    setIsRaceDrawerOpen(false);
                    setIsRoundsHelpOpen(false);
                  }}
                  className={`flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
                    active
                      ? 'border border-[#E5B94E]/45 bg-[#2C241D] text-[#FFF2C2]'
                      : 'text-[#B8AA98] active:bg-[#211B16]'
                  }`}
                >
                  {tab.sealed && (
                    <Lock
                      className={`h-3 w-3 shrink-0 ${
                        active ? 'text-[#E5B94E]' : 'text-[#9E8F7D]'
                      }`}
                    />
                  )}
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* RACE SWITCHER BAR (Prev / All 7 Races Drawer / Next) — Golden Globes only */}
        {isGlobesView && (
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleStepCategory(-1)}
              aria-label="Previous race"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[rgba(218,179,98,0.20)] bg-[#211B16] text-[#D8CBB8] active:bg-[#2C241D]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsRaceDrawerOpen(true)}
              className="flex h-11 min-h-[44px] min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-[rgba(218,179,98,0.26)] bg-[#211B16] px-3 text-left active:bg-[#2C241D]"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[#E5B94E]" />
                <span className="truncate text-[12px] font-bold text-[#F5EFE6]">
                  {category.shortName}
                </span>
                <span className="font-mono-tabular tabular-nums text-[11px] text-[#B8AA98]">
                  ({catIdx + 1}/7)
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono-tabular text-[11px] font-bold ${raceCall.badgeClass}`}
                >
                  {raceCall.shortLabel}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#B8AA98]" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleStepCategory(1)}
              aria-label="Next race"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[rgba(218,179,98,0.20)] bg-[#211B16] text-[#D8CBB8] active:bg-[#2C241D]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        <LiveApiKeyPopover
          isOpen={isByokOpen}
          onClose={onCloseByok}
          currentKey={byokKey}
          isLoading={isLiveLoading}
          inlineNotice={byokNotice}
          onSubmitKey={onSubmitByokKey}
          onClearKey={onClearByokKey}
          variant="mobile"
        />

        {isGlobesView && (
          <RoundsExplainerPopover
            isOpen={isRoundsHelpOpen && !isByokOpen}
            onClose={() => setIsRoundsHelpOpen(false)}
            currentRoundIndex={roundIndex}
            rounds={replay.rounds}
            onSelectRound={onRoundChange}
            variant="mobile"
            triggerSelector="#mobile-rounds-trigger"
          />
        )}

        {liveToast && !isByokOpen && (
          <div
            role="status"
            aria-live="polite"
            className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[rgba(229,185,78,0.28)] bg-[#211B16] pl-3 pr-1 py-1 text-[11px] text-[#E8DCC8]"
          >
            <span>{liveToast}</span>
            <button
              type="button"
              onClick={onDismissToast}
              aria-label="Dismiss notice"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#9E8F7D] hover:text-[#F5EFE6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </header>

      {/* SCROLLABLE MAIN VIEWPORT */}
      {!isGlobesView ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {activeView === 'season-scoreboard' ? (
            <SeasonScoreboard
              onSelectEventView={(v) => {
                onSelectView?.(v);
              }}
            />
          ) : (
            <ScaffoldEventView
              eventId={activeView}
              onOpenScoreboard={() => onSelectView?.('season-scoreboard')}
              onReturnToGlobes={() => onSelectView?.('golden-globes-2027')}
            />
          )}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {/* === TAB 1: ELECTION RESULTS === */}
          {activeTab === 'results' && (
            <div className="space-y-3 pb-4">
              <section className="m3e-gala-hero-card overflow-hidden">
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-eyebrow text-[11px] font-semibold text-[#D4C8B8]">
                      {category.name}
                    </span>
                    <InfoTooltip
                      title="Race Call Thresholds"
                      content="SOLID: ≥85.0% Monte Carlo win odds · LIKELY: 60.0–84.9% · TOSS-UP: <60.0%."
                      ariaLabel="Explain race call thresholds"
                      align="right"
                      className="min-h-[44px] -my-2"
                    >
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold ${raceCall.badgeClass}`}
                      >
                        {raceCall.projected && <CheckCircle2 className="h-3 w-3" />}
                        {raceCall.shortLabel}
                      </span>
                    </InfoTooltip>
                  </div>

                  {/* Zero-Leak Market Firewall Explainer Bar */}
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-emerald-400/25 bg-emerald-500/8 px-2.5 py-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#34D399]">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                      <span>Zero-Leak Market Firewall</span>
                    </div>
                    <InfoTooltip
                      title="Zero-Leak Market Firewall"
                      content="Synthetic voters never see Kalshi or Polymarket prices in their prompts. Prediction market quotes are overlaid strictly after voting for external comparison."
                      ariaLabel="Explain Zero-Leak Market Firewall"
                      align="right"
                      className="min-h-[44px] min-w-[44px] -my-3 -mr-2"
                    />
                  </div>

                  <div className="mt-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: GALA_CANDIDATE_COLORS[0] }}
                        />
                        <span className="truncate font-editorial text-[19px] font-semibold text-[#F5EFE6]">
                          {leader.name}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono-tabular tabular-nums text-[13px] font-bold text-[#F6D87A]">
                        {leaderPct.toFixed(1)}%
                        <span className="ml-1.5 font-sans tabular-nums text-[11px] font-medium text-[#B8AA98]">
                          (+{leadMargin.toFixed(1)} pts)
                        </span>
                      </div>
                    </div>

                    {runnerUp && (
                      <div className="min-w-0 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <span className="truncate text-[13px] font-semibold text-[#E8DED0]">
                            {runnerUp.name}
                          </span>
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: GALA_CANDIDATE_COLORS[1] }}
                          />
                        </div>
                        <div className="mt-0.5 font-mono-tabular tabular-nums text-[13px] font-bold text-[#F47286]">
                          {runnerUpPct.toFixed(1)}%
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Golden Envelope Odds Split Bar */}
                  <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-[#D4C8B8]">
                    <span>Golden Envelope Odds Split</span>
                    <span className="font-mono-tabular tabular-nums text-[#9E8F7D]">
                      N={trialCount} runs
                    </span>
                  </div>
                  <div className="relative mt-1.5 h-3.5 w-full overflow-hidden rounded-full border border-[rgba(218,179,98,0.22)] bg-[#211B16]">
                    <div className="flex h-full w-full">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, leaderPct)}%`,
                          background: 'linear-gradient(90deg, #D1A032 0%, #F2CF73 100%)',
                        }}
                      />
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100 - leaderPct, runnerUpPct)}%`,
                          background: 'linear-gradient(90deg, #681625 0%, #8E2236 100%)',
                        }}
                      />
                      {othersPct > 0 && (
                        <div
                          className="h-full bg-[#6E6053] transition-all duration-300"
                          style={{ width: `${othersPct}%` }}
                        />
                      )}
                    </div>
                    <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-[#FFF2C2]/80" />
                  </div>

                  <div className="mt-2 flex items-center justify-between font-mono-tabular tabular-nums text-[11px] text-[#B8AA98]">
                    <span>N={trialCount} Forecast</span>
                    <span>50% mark</span>
                    <span>Kalshi {category.kalshiVolume}</span>
                  </div>

                  <p className="mt-3 rounded-lg border border-[rgba(218,179,98,0.16)] border-l-2 border-l-[#E5B94E]/75 bg-[#1D1813] px-3 py-2 text-[12px] leading-relaxed text-[#D4C8B8]">
                    <strong className="text-[#F5EFE6]">Why we got here:</strong> Across{' '}
                    <span className="font-mono-tabular">N={trialCount}</span> firewalled 200-voter
                    runs, <strong className="text-[#F6D87A]">{leader.name}</strong> wins{' '}
                    <span className="font-mono-tabular">{leaderPct.toFixed(1)}%</span> of simulated
                    envelopes.{' '}
                    {/[.!?]$/.test(leader.winPath.trim())
                      ? leader.winPath.trim()
                      : `${leader.winPath.trim()}.`}
                  </p>
                </div>

                {/* Mini Dark-Gala Swarm Strip (3-Cluster Zero-Collision Layout) */}
                <div className="border-t border-[rgba(218,179,98,0.14)]">
                  <div className="h-[168px] w-full">
                    <MobileSwarmViewport
                      voters={voters}
                      categoryId={categoryId}
                      topFirstId={leader.id}
                      topFirstName={leader.name}
                      topSecondId={runnerUp?.id ?? null}
                      topSecondName={runnerUp?.name ?? null}
                      compact
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[rgba(218,179,98,0.14)] bg-[#191511] px-4 py-2">
                    <span className="truncate font-mono-tabular tabular-nums text-[11px] text-[#B8AA98]">
                      R{currentRound.roundNumber}/{replay.rounds.length} · {currentRound.phaseName}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('swarm')}
                      className="flex min-h-[44px] shrink-0 items-center rounded-full border border-[#E5B94E]/35 bg-[#2C241D] px-3.5 py-2 font-mono-tabular text-[11px] font-semibold text-[#FFF2C2]"
                    >
                      Live Swarm →
                    </button>
                  </div>
                </div>
              </section>

              {/* CANDIDATE RESULTS TABLE */}
              <section className="m3e-gala-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-[rgba(218,179,98,0.12)] bg-[#191511] px-4 py-2">
                  <span className="text-[11px] text-[#9E8F7D]">
                    Tap any nominee for precursors &amp; win path
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#B8AA98]">
                    pp = %-pts
                  </span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_52px_50px_68px] items-center gap-1.5 border-b border-[rgba(218,179,98,0.14)] bg-[#211B16] px-3.5 py-2.5 font-eyebrow text-[11px] font-semibold text-[#B8AA98]">
                  <span>Nominee</span>
                  <span className="text-right">Swarm</span>
                  <span className="text-right">Kalshi</span>
                  <span className="text-right">Edge</span>
                </div>

                <div className="divide-y divide-[rgba(218,179,98,0.10)]">
                  {sortedNominees.map((nom, idx) => {
                    const swarmPct = activeWinProbs[nom.id] ?? 0;
                    const edge = Number((swarmPct - nom.kalshi).toFixed(1));
                    const isExpanded = expandedNomId === nom.id;
                    const accentColor = GALA_CANDIDATE_COLORS[idx] ?? '#9E8F7D';

                    return (
                      <div key={nom.id}>
                        <button
                          type="button"
                          onClick={() => setExpandedNomId(isExpanded ? null : nom.id)}
                          className="relative min-h-[44px] w-full px-3.5 py-3 text-left active:bg-[#2C241D]"
                        >
                          <span
                            className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r"
                            style={{ backgroundColor: accentColor }}
                          />
                          <div className="grid grid-cols-[minmax(0,1fr)_52px_50px_68px] items-center gap-1.5">
                            <div className="min-w-0 pr-1">
                              <div className="flex items-center gap-1">
                                <span className="truncate text-[13px] font-bold text-[#F5EFE6]">
                                  {nom.name}
                                </span>
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[#B8AA98]" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#B8AA98]" />
                                )}
                              </div>
                              <div className="truncate text-[11px] text-[#B8AA98]">
                                {nom.film} · {nom.distributor}
                              </div>
                            </div>

                            <div className="text-right font-mono-tabular tabular-nums text-[12px] font-bold text-[#F6D87A]">
                              {swarmPct.toFixed(1)}%
                            </div>
                            <div className="text-right font-mono-tabular tabular-nums text-[12px] text-[#D8CBB8]">
                              {nom.kalshi.toFixed(1)}%
                            </div>
                            <div className="text-right font-mono-tabular tabular-nums">
                              <span
                                className={`inline-block rounded-full border px-1.5 py-0.5 text-[11px] font-bold ${
                                  edge >= 0
                                    ? 'border-[#10B981]/35 bg-[#10B981]/16 text-[#34D399]'
                                    : 'border-[#F87171]/35 bg-[#EF4444]/16 text-[#FCA5A5]'
                                }`}
                              >
                                {edge >= 0 ? '+' : ''}
                                {edge.toFixed(1)}pp
                              </span>
                            </div>
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="space-y-1.5 border-t border-[rgba(218,179,98,0.10)] bg-[#211B16] px-4 py-3 text-[12px]">
                            <div>
                              <span className="font-mono-tabular text-[11px] font-bold uppercase text-[#F6D87A]">
                                Pre-Jan 2 Precursors:{' '}
                              </span>
                              <span className="text-[#E8DED0]">{nom.precursors}</span>
                            </div>
                            <div>
                              <span className="font-mono-tabular text-[11px] font-bold uppercase text-[#F47286]">
                                Path to Victory:{' '}
                              </span>
                              <span className="text-[#D8CBB8]">{nom.winPath}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* NEWS SHOCKS 2-COLUMN GRID */}
              <section className="m3e-gala-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-eyebrow text-[11px] font-semibold text-[#F6D87A]">
                    <Zap className="h-3.5 w-3.5 text-[#E5B94E]" />
                    Inject News Shock
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#9E8F7D]">Pre-Jan 2</span>
                </div>
                <p className="mt-1 text-[11px] text-[#9E8F7D]">
                  Hypothetical what-if stress tests injected before R3
                </p>

                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {NEWS_SHOCK_OPTIONS.map((opt, idx) => {
                    const active = newsShock === opt.id;
                    const displayLabel =
                      opt.id === 'NONE' ? 'No Shock (Baseline Lock)' : opt.shortLabel;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onNewsShockChange(opt.id)}
                        className={`${
                          idx === 0 ? 'col-span-2' : ''
                        } min-h-[44px] rounded-lg border px-3 py-2 text-left text-[12px] font-semibold transition ${
                          active
                            ? 'border-[#E5B94E]/65 bg-[#4A121C] text-[#FFF2C2]'
                            : 'border-[rgba(218,179,98,0.16)] bg-[#211B16] text-[#D8CBB8]'
                        }`}
                      >
                        {displayLabel}
                      </button>
                    );
                  })}
                </div>

                <p className="mt-2.5 rounded-lg border border-[rgba(218,179,98,0.14)] bg-[#211B16] px-3 py-2 text-[11px] leading-snug text-[#D4C8B8]">
                  <strong className="text-[#F6D87A]">Active:</strong>{' '}
                  {activeShockOption.headline ??
                    'Baseline lock active — no hypothetical late-breaking shock injected.'}
                </p>
              </section>

              {/* SCENARIO MODELS */}
              <section className="m3e-gala-card p-4">
                <div className="mb-2 flex items-center gap-1.5 font-eyebrow text-[11px] font-semibold text-[#D4C8B8]">
                  <Sliders className="h-3.5 w-3.5 text-[#E5B94E]" />
                  Electorate Scenarios
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {GLOBES_DATA.scenarios.map((sc) => {
                    const active = sc.id === scenarioId;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => onSelectScenario(sc.id)}
                        className={`min-h-[44px] rounded-lg border px-3 py-2 text-left text-[12px] font-semibold transition ${
                          active
                            ? 'border-[#E5B94E]/55 bg-[#2C241D] text-[#FFF2C2]'
                            : 'border-[rgba(218,179,98,0.16)] bg-[#211B16] text-[#D8CBB8]'
                        }`}
                      >
                        {SCENARIO_DISPLAY_LABELS[sc.id] ?? sc.shortLabel}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2.5 rounded-lg border border-[rgba(218,179,98,0.14)] bg-[#211B16] px-3 py-2 text-[11px] leading-snug text-[#D4C8B8]">
                  <strong className="text-[#F5DF9F]">
                    {SCENARIO_DISPLAY_LABELS[activeScenarioConfig.id] ??
                      activeScenarioConfig.shortLabel}
                    :
                  </strong>{' '}
                  {activeScenarioConfig.description}
                </p>
              </section>
            </div>
          )}

          {/* === TAB 2: SWARM === */}
          {activeTab === 'swarm' && (
            <div className="flex h-full flex-col gap-3 pb-2">
              <div className="m3e-gala-card space-y-2.5 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onTogglePlay}
                      className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5B94E]/35 bg-[#2C241D] text-[#FFF2C2]"
                      aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
                    >
                      {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={onCycleSpeed}
                      aria-label={`Playback speed ${playbackSpeed}x`}
                      className="min-h-[44px] rounded-lg border border-[rgba(218,179,98,0.20)] bg-[#211B16] px-3.5 py-2 font-mono-tabular tabular-nums text-[12px] font-bold text-[#F5EFE6]"
                    >
                      {playbackSpeed}x
                    </button>
                  </div>
                  <span className="truncate font-mono-tabular text-[11px] font-semibold text-[#D8CBB8]">
                    {currentRound.phaseName} · {currentRound.dateLabel}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {replay.rounds.map((r, idx) => {
                    const shortPhase = ['Drop', 'Wave', 'Pivot', 'Lock'][idx] ?? `R${r.roundNumber}`;
                    return (
                      <button
                        key={r.roundNumber}
                        type="button"
                        onClick={() => onRoundChange(idx)}
                        className={`min-h-[44px] rounded-lg py-1.5 text-center font-mono-tabular transition ${
                          idx === roundIndex
                            ? 'bg-gradient-to-b from-[#F0CA6C] to-[#D4A236] font-bold text-[#1A140B]'
                            : 'border border-[rgba(218,179,98,0.14)] bg-[#211B16] text-[#D8CBB8]'
                        }`}
                      >
                        <div className="text-[11px] font-bold leading-none">R{r.roundNumber}</div>
                        <div className="mt-1 text-[11px] leading-none opacity-90">{shortPhase}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="m3e-gala-swarm-card relative min-h-[220px] flex-1 overflow-hidden">
                <MobileSwarmViewport
                  voters={voters}
                  categoryId={categoryId}
                  topFirstId={leader.id}
                  topFirstName={leader.name}
                  topSecondId={runnerUp?.id ?? null}
                  topSecondName={runnerUp?.name ?? null}
                  highlightedBlocId={selectedBlocId}
                  onTapBloc={(blocId) => setSelectedBlocId(blocId)}
                />
              </div>

              <div className="shrink-0 space-y-2.5">
                <div className="grid grid-cols-3 gap-1.5">
                  {GLOBES_DATA.blocs.map((b) => {
                    const active = b.id === selectedBlocId;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBlocId(b.id)}
                        className={`flex min-h-[44px] items-center justify-between gap-1 rounded-lg border px-2 py-1.5 text-left font-mono-tabular text-[11px] font-semibold ${
                          active
                            ? 'border-[#E5B94E] bg-[#E5B94E] font-bold text-[#1A140B]'
                            : 'border-[rgba(218,179,98,0.16)] bg-[#211B16] text-[#D8CBB8]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: active ? '#1A140B' : b.color }}
                          />
                          <span className="truncate">{COMPACT_BLOC_LABELS[b.id] ?? b.shortName}</span>
                        </span>
                        <span
                          className={`shrink-0 tabular-nums text-[11px] ${
                            active ? 'text-[#281B07]' : 'text-[#B8AA98]'
                          }`}
                        >
                          {b.share}%
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedBlocSnap && (
                  <div className="m3e-gala-card p-4 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#F5EFE6]">
                        {selectedBlocMeta.name} ({selectedBlocMeta.share}%)
                      </span>
                      <span className="flex shrink-0 items-center gap-1 rounded-full border border-[#E5B94E]/35 bg-[#382B14] px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold text-[#F6D87A]">
                        <Lock className="h-3 w-3" />
                        KPMG
                      </span>
                    </div>
                    <p className="mt-1.5 leading-snug text-[#E8DED0]">
                      “{selectedBlocSnap.privateSecretBallot}”
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* === TAB 3: PRECINCTS / WIRE === */}
          {activeTab === 'precincts' && (
            <div className="space-y-3 pb-4">
              <div className="m3e-gala-card flex items-start justify-between gap-2 p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-eyebrow text-[11px] font-semibold text-[#F6D87A]">
                    <span>
                      Live Ballot Wire · Round {currentRound.roundNumber}/{replay.rounds.length}
                    </span>
                    <InfoTooltip
                      title="AI-Simulated Deliberation Wire"
                      content="These quotes are AI-simulated deliberations from 9 synthetic journalist blocs — not real KPMG leaks. Private secret ballots are hidden from other agents to prevent groupthink."
                      ariaLabel="Explain AI-Simulated Ballot Wire"
                      className="min-h-[44px] min-w-[44px] -my-3"
                    />
                  </div>
                  <div className="mt-1 text-[12px] text-[#D4C8B8]">{currentRound.headline}</div>
                  <div className="mt-1 text-[11px] text-[#9E8F7D]">
                    AI-simulated deliberations under a private-ballot firewall (not real KPMG leaks).
                  </div>
                </div>
                <ShieldCheck className="h-4.5 w-4.5 shrink-0 text-[#34D399]" />
              </div>

              {currentRound.blocSnapshots.map((snap) => {
                const bloc = getBloc(snap.blocId);
                return (
                  <article key={snap.blocId} className="m3e-gala-card space-y-2.5 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: bloc.color }}
                        />
                        <span className="line-clamp-2 text-[13px] font-bold leading-snug text-[#F5EFE6]">
                          {bloc.name}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full border border-[rgba(218,179,98,0.18)] bg-[#211B16] px-2.5 py-0.5 font-mono-tabular tabular-nums text-[11px] font-semibold text-[#D8CBB8]">
                        {bloc.share}% · {bloc.voterCount}v
                      </span>
                    </div>

                    <div className="rounded-lg border border-[rgba(218,179,98,0.12)] bg-[#211B16] p-3">
                      <div className="mb-1 flex items-center gap-1.5 font-eyebrow text-[11px] font-semibold text-[#D4C8B8]">
                        <Eye className="h-3 w-3 text-[#D4C8B8]" />
                        Public Screening Buzz
                      </div>
                      <p className="text-[12px] leading-snug text-[#E8DED0]">“{snap.publicBuzz}”</p>
                    </div>

                    <div className="rounded-lg border border-[#E5B94E]/30 bg-[#2A2113]/85 p-3">
                      <div className="mb-1 flex items-center gap-1.5 font-eyebrow text-[11px] font-semibold text-[#F6D87A]">
                        <EyeOff className="h-3 w-3 text-[#E5B94E]" />
                        Private Secret Ballot (KPMG Firewall)
                      </div>
                      <p className="text-[12px] leading-snug text-[#FFF2C2]">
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
              <div className="grid grid-cols-2 gap-3">
                <div className="m3e-gala-card p-4">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-eyebrow text-[11px] font-semibold text-[#B8AA98]">
                      MAE vs. Kalshi
                    </span>
                    <InfoTooltip
                      title="Mean Absolute Error (MAE)"
                      content="Average percentage-point (pp) gap between Swarm N=100 odds and pre-lock Kalshi mid-prices across all 7 categories. Lower = tighter alignment."
                      ariaLabel="Explain MAE vs. Kalshi"
                      align="left"
                      className="min-h-[44px] min-w-[44px] -my-3 -mr-2"
                    />
                  </div>
                  <div className="mt-1 font-mono-tabular tabular-nums text-[20px] font-bold text-[#34D399]">
                    {sweepV12?.calibration?.overall?.maeVsKalshi.toFixed(2)}pp
                  </div>
                  <div className="mt-1 text-[11px] leading-snug text-[#9E8F7D]">
                    Avg gap vs. Kalshi (pp · lower = closer)
                  </div>
                  <div className="mt-1 font-mono-tabular tabular-nums text-[11px] text-[#B8AA98]">
                    {sweepV10?.calibration?.overall?.maeVsKalshi.toFixed(2)} →{' '}
                    {sweepV11?.calibration?.overall?.maeVsKalshi.toFixed(2)} →{' '}
                    {sweepV12?.calibration?.overall?.maeVsKalshi.toFixed(2)}
                  </div>
                </div>

                <div className="m3e-gala-card p-4">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-eyebrow text-[11px] font-semibold text-[#B8AA98]">
                      v1.2 Brier (N=100)
                    </span>
                    <InfoTooltip
                      title="Pre-Lock Brier Score"
                      content="Measures squared probability distance vs. Kalshi across all 7 Golden Globes categories (0.0000 = identical; lower = closer calibration). Realized accuracy scores on Jan 10 PT."
                      ariaLabel="Explain v1.2 Brier Score"
                      align="right"
                      className="min-h-[44px] min-w-[44px] -my-3 -mr-2"
                    />
                  </div>
                  <div className="mt-1 font-mono-tabular tabular-nums text-[20px] font-bold text-[#F6D87A]">
                    {sweepV12?.calibration?.overall?.brierVsKalshi.toFixed(4)}
                  </div>
                  <div className="mt-1 text-[11px] leading-snug text-[#9E8F7D]">
                    Pre-lock calibration vs. Kalshi (0 = exact)
                  </div>
                  <div className="mt-1 font-mono-tabular tabular-nums text-[11px] text-[#B8AA98]">
                    {sweepV10?.calibration?.overall?.brierVsKalshi.toFixed(4)} →{' '}
                    {sweepV11?.calibration?.overall?.brierVsKalshi.toFixed(4)} →{' '}
                    {sweepV12?.calibration?.overall?.brierVsKalshi.toFixed(4)}
                  </div>
                </div>
              </div>

              <div className="m3e-gala-card overflow-hidden">
                <div className="border-b border-[rgba(218,179,98,0.12)] bg-[#191511] px-3.5 py-2 text-[11px] text-[#9E8F7D]">
                  Mechanistic model iterations: v1.0 baseline → v1.1 bloc/precursor tuning → v1.2
                  discourse &amp; repeat-film rules (zero market-odds input).
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_46px_46px_48px_52px] gap-1.5 border-b border-[rgba(218,179,98,0.14)] bg-[#211B16] px-3.5 py-2.5 font-eyebrow text-[11px] font-semibold text-[#B8AA98]">
                  <span>Nominee</span>
                  <span className="text-right">v1.0</span>
                  <span className="text-right">v1.1</span>
                  <span className="text-right text-[#F6D87A]">v1.2</span>
                  <span className="text-right">Kalshi</span>
                </div>
                <div className="divide-y divide-[rgba(218,179,98,0.09)]">
                  {diffRows.map((row) => (
                    <div
                      key={`${row.catShort}-${row.nomName}`}
                      className="grid grid-cols-[minmax(0,1fr)_46px_46px_48px_52px] items-center gap-1.5 px-3.5 py-2.5 font-mono-tabular tabular-nums text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-sans text-[12px] font-semibold text-[#F5EFE6]">
                          {row.nomName}
                        </div>
                        <div className="truncate text-[11px] text-[#9E8F7D]">{row.catShort}</div>
                      </div>
                      <span className="text-right text-[#9E8F7D]">{row.p10.toFixed(1)}%</span>
                      <span className="text-right text-[#D4C8B8]">{row.p11.toFixed(1)}%</span>
                      <span className="text-right font-bold text-[#F6D87A]">
                        {row.p12.toFixed(1)}%
                      </span>
                      <span className="text-right text-[#D8CBB8]">{row.kalshi.toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* FIXED BOTTOM NAVIGATION (Golden Globes Desk only) */}
      {isGlobesView && (
        <nav
          aria-label="Mobile navigation"
          className="shrink-0 grid grid-cols-4 border-t border-[rgba(218,179,98,0.16)] bg-[#191511] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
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
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveTab(id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg py-1 transition ${
                  active ? 'bg-[#2C241D]/70 text-[#F6D87A]' : 'text-[#9E8F7D]'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
                <span className="text-[11px] font-semibold">{label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* ALL-7 RACES DRAWER */}
      {isGlobesView && isRaceDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="All 7 Golden Globe Races"
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-xs"
          onClick={() => setIsRaceDrawerOpen(false)}
        >
          <div
            className="max-h-[82dvh] overflow-y-auto rounded-t-3xl border-t border-[rgba(229,185,78,0.30)] bg-[#191511] px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-18px_44px_rgba(0,0,0,0.75)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <div className="font-eyebrow text-[11px] font-semibold text-[#F6D87A]">
                  All 7 Golden Globe Races
                </div>
                <div className="mt-0.5 text-[11px] text-[#B8AA98]">
                  N={trialCount} forecast · SOLID ≥85% · LIKELY 60–84% · TOSS-UP &lt;60%
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRaceDrawerOpen(false)}
                aria-label="Close race picker"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[rgba(218,179,98,0.22)] bg-[#211B16] text-[#F5EFE6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              {GLOBES_DATA.categories.map((cat) => {
                const active = cat.id === categoryId;
                const catProbs =
                  mode === 'replay' &&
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
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition ${
                      active
                        ? 'border-[#E5B94E]/60 bg-[#2C241D]'
                        : 'border-[rgba(218,179,98,0.14)] bg-[#211B16]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-eyebrow text-[11px] font-semibold text-[#B8AA98]">
                          {cat.shortName}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono-tabular text-[11px] font-bold ${call.badgeClass}`}
                        >
                          {call.shortLabel}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[13px] font-bold text-[#F5EFE6]">
                        {topNom.name}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono-tabular tabular-nums">
                      <div className="text-[13px] font-bold text-[#F6D87A]">
                        {topPct.toFixed(1)}%
                      </div>
                      <div className="text-[11px] text-[#B8AA98]">+{margin.toFixed(1)} pts</div>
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
