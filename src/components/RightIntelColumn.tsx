import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Info, Lock, X } from 'lucide-react';
import { GLOBES_DATA, getBloc, getCategory } from '../data/globes2027';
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

export interface RightIntelColumnProps {
  replay: ReplaySeed;
  voters: SyntheticVoter[];
  sweepV10: SweepBenchmark | null;
  sweepV11: SweepBenchmark | null;
  sweepV12: SweepBenchmark | null;
  categoryId: CategoryId;
  scenarioId: ScenarioId;
  roundIndex: number;
  newsShock: NewsShockId;
  mode?: 'replay' | 'live';
}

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

interface GalaCluster {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
  count: number;
  pct: number;
  glowInner: string;
  glowMid: string;
  coreFill: string;
  ringStroke: string;
  dotCore: string;
  dotGlow: string;
  arcStroke: string;
  subTextColor: string;
}

export const RightIntelColumn: React.FC<RightIntelColumnProps> = ({
  replay,
  voters,
  sweepV10,
  sweepV11,
  sweepV12,
  categoryId,
  scenarioId,
  roundIndex,
  newsShock,
  mode = 'replay',
}) => {
  const [activeBlocFilter, setActiveBlocFilter] = useState<BlocId | null>(null);
  const [selectedVoter, setSelectedVoter] = useState<SyntheticVoter | null>(null);
  const [intelTab, setIntelTab] = useState<'wire' | 'diff'>('wire');
  const [diffSubView, setDiffSubView] = useState<'contenders' | 'categories'>('contenders');

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const votersRef = useRef<SyntheticVoter[]>(voters);
  const [dims, setDims] = useState({ width: 660, height: 340 });

  const category = getCategory(categoryId);
  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];
  const activeShockMeta = NEWS_SHOCK_OPTIONS.find((s) => s.id === newsShock);
  const voterCount = voters.length || replay.voterCount || 200;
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

  const topTwo = useMemo(() => {
    const sorted = [...category.nominees].sort(
      (a, b) => (activeWinProbs[b.id] ?? 0) - (activeWinProbs[a.id] ?? 0) || b.kalshi - a.kalshi
    );
    return { first: sorted[0], second: sorted[1] };
  }, [category, activeWinProbs]);

  useEffect(() => {
    const prevById = new Map(votersRef.current.map((v) => [v.id, v]));
    votersRef.current = voters.map((v, i) => {
      const prev = prevById.get(v.id);
      if (prev) {
        return { ...v, x: prev.x, y: prev.y, vx: prev.vx, vy: prev.vy };
      }
      const angle = (i * 137.5 * Math.PI) / 180;
      return {
        ...v,
        x: dims.width * 0.5 + Math.cos(angle) * 145,
        y: dims.height * 0.5 + Math.sin(angle) * 105,
        vx: 0,
        vy: 0,
      };
    });
  }, [voters, dims.width, dims.height]);

  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(320, Math.floor(entry.contentRect.width));
        const h = Math.max(220, Math.floor(entry.contentRect.height));
        setDims({ width: w, height: h });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clusters = useMemo<GalaCluster[]>(() => {
    let c1 = 0;
    let c2 = 0;
    let cOther = 0;
    for (const v of voters) {
      const pick = v.currentBallot[categoryId];
      if (pick === topTwo.first.id) c1++;
      else if (pick === topTwo.second.id) c2++;
      else cOther++;
    }
    const total = voters.length || 200;
    const p1 = Math.round((c1 / total) * 100);
    const p2 = Math.round((c2 / total) * 100);
    const pO = Math.max(0, 100 - p1 - p2);

    const isWideCanvas = dims.width >= 760;
    const minDim = Math.min(dims.width, dims.height);
    const r1 = Math.max(
      48,
      Math.min(minDim * (isWideCanvas ? 0.25 : 0.21), 40 + Math.sqrt(p1) * (isWideCanvas ? 3.6 : 3.1))
    );
    const r2 = Math.max(
      40,
      Math.min(minDim * (isWideCanvas ? 0.21 : 0.18), 36 + Math.sqrt(p2) * (isWideCanvas ? 3.0 : 2.6))
    );
    const rO = Math.max(
      32,
      Math.min(minDim * (isWideCanvas ? 0.16 : 0.14), 28 + Math.sqrt(pO) * (isWideCanvas ? 2.4 : 2.1))
    );

    const result: GalaCluster[] = [
      {
        id: topTwo.first.id,
        label: topTwo.first.name,
        x: dims.width * (isWideCanvas ? (cOther > 0 ? 0.25 : 0.34) : cOther > 0 ? 0.31 : 0.33),
        y: dims.height * (isWideCanvas ? 0.48 : cOther > 0 ? 0.39 : 0.43),
        radius: r1,
        count: c1,
        pct: p1,
        glowInner: 'rgba(229, 185, 78, 0.34)',
        glowMid: 'rgba(184, 132, 32, 0.12)',
        coreFill: 'rgba(46, 34, 15, 0.84)',
        ringStroke: 'rgba(246, 216, 122, 0.82)',
        dotCore: '#F6D87A',
        dotGlow: 'rgba(229, 185, 78, 0.55)',
        arcStroke: 'rgba(229, 185, 78, 0.24)',
        subTextColor: '#F6D87A',
      },
      {
        id: topTwo.second.id,
        label: topTwo.second.name,
        x: dims.width * (isWideCanvas ? (cOther > 0 ? 0.75 : 0.66) : cOther > 0 ? 0.72 : 0.69),
        y: dims.height * (isWideCanvas ? 0.48 : cOther > 0 ? 0.48 : 0.56),
        radius: r2,
        count: c2,
        pct: p2,
        glowInner: 'rgba(166, 36, 58, 0.40)',
        glowMid: 'rgba(127, 29, 46, 0.14)',
        coreFill: 'rgba(56, 15, 24, 0.86)',
        ringStroke: 'rgba(217, 70, 95, 0.78)',
        dotCore: '#E8556D',
        dotGlow: 'rgba(217, 70, 95, 0.52)',
        arcStroke: 'rgba(217, 70, 95, 0.24)',
        subTextColor: '#F5B8C2',
      },
    ];

    if (cOther > 0) {
      result.push({
        id: '__others__',
        label: 'Others',
        x: dims.width * (isWideCanvas ? 0.5 : 0.45),
        y: dims.height * (isWideCanvas ? 0.62 : 0.72),
        radius: rO,
        count: cOther,
        pct: pO,
        glowInner: 'rgba(168, 146, 122, 0.26)',
        glowMid: 'rgba(120, 102, 84, 0.08)',
        coreFill: 'rgba(38, 31, 25, 0.86)',
        ringStroke: 'rgba(184, 170, 152, 0.55)',
        dotCore: '#C2B19C',
        dotGlow: 'rgba(184, 170, 152, 0.35)',
        arcStroke: 'rgba(184, 170, 152, 0.16)',
        subTextColor: '#C8B9A3',
      });
    }

    return result;
  }, [voters, categoryId, topTwo, dims]);

  const coalitionStory = useMemo(() => {
    const firstByBloc = new Map<BlocId, number>();
    const secondByBloc = new Map<BlocId, number>();
    for (const v of voters) {
      const pick = v.currentBallot[categoryId];
      if (pick === topTwo.first.id) {
        firstByBloc.set(v.blocId, (firstByBloc.get(v.blocId) ?? 0) + 1);
      } else if (topTwo.second && pick === topTwo.second.id) {
        secondByBloc.set(v.blocId, (secondByBloc.get(v.blocId) ?? 0) + 1);
      }
    }
    const sortEntries = (map: Map<BlocId, number>) =>
      [...map.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([blocId, count]) => ({
          blocId,
          name: getBloc(blocId).shortName,
          count,
        }));
    const firstTop = sortEntries(firstByBloc).slice(0, 2);
    const secondTop = sortEntries(secondByBloc).slice(0, 2);
    const c1 = clusters[0];
    const c2 = clusters[1];
    return {
      firstTop,
      secondTop,
      c1Count: c1?.count ?? 0,
      c1Pct: c1?.pct ?? 0,
      c2Count: c2?.count ?? 0,
      c2Pct: c2?.pct ?? 0,
    };
  }, [voters, categoryId, topTwo, clusters]);

  // Close Public Buzz vs. Secret Ballot Inspector on Escape
  useEffect(() => {
    if (!selectedVoter && !activeBlocFilter) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedVoter(null);
        setActiveBlocFilter(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedVoter, activeBlocFilter]);

  // 60fps Obsidian Gala Swarm Canvas Loop (Warm Gold Dot Grid + Glowing Rings + Curved Arcs)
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
    const cSecond = clusters[1];
    const cOthers = clusters[2] ?? cSecond;
    let frame = 0;
    let rafId = 0;

    const render = () => {
      if (document.hidden) {
        rafId = window.requestAnimationFrame(render);
        return;
      }

      if (!prefersReducedMotion) {
        frame += 1;
      }
      const W = dims.width;
      const H = dims.height;

      // 1. Deep velvet-charcoal gala canvas (#16120E) with soft radial warmth
      ctx.fillStyle = '#16120E';
      ctx.fillRect(0, 0, W, H);

      const stageVignette = ctx.createRadialGradient(
        W * 0.46,
        H * 0.48,
        24,
        W * 0.5,
        H * 0.5,
        Math.max(W, H) * 0.72
      );
      stageVignette.addColorStop(0, 'rgba(42, 33, 24, 0.26)');
      stageVignette.addColorStop(1, 'rgba(12, 9, 7, 0.55)');
      ctx.fillStyle = stageVignette;
      ctx.fillRect(0, 0, W, H);

      // 2. Faint warm-gold dot grid
      ctx.fillStyle = 'rgba(212, 175, 55, 0.085)';
      const step = 20;
      for (let gx = 12; gx < W; gx += step) {
        for (let gy = 12; gy < H; gy += step) {
          ctx.fillRect(gx, gy, 1.15, 1.15);
        }
      }

      // 3. Soft radial outer cluster halos
      for (const cl of clusters) {
        const pulse = prefersReducedMotion ? 0 : Math.sin(frame * 0.025 + cl.x * 0.01) * 3;
        const haloR = cl.radius * 2.05 + pulse;
        const halo = ctx.createRadialGradient(cl.x, cl.y, cl.radius * 0.35, cl.x, cl.y, haloR);
        halo.addColorStop(0, cl.glowInner);
        halo.addColorStop(0.5, cl.glowMid);
        halo.addColorStop(1, 'rgba(22, 18, 14, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cl.x, cl.y, haloR, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Update voter physics in luminous orbital constellations around clusters
      const list = votersRef.current;
      const edgePad = 14;
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        const pick = v.currentBallot[categoryId];
        const cl =
          pick === cFirst.id ? cFirst : pick === cSecond.id ? cSecond : cOthers;

        const dir = i % 2 === 0 ? 1 : -1;
        const goldenAngle = i * 2.39996 + (prefersReducedMotion ? 0 : frame * 0.0022 * dir);
        const cosA = Math.cos(goldenAngle);
        const sinA = Math.sin(goldenAngle);
        const bandT = ((i * 37) % 100) / 100;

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
        const maxSafeR = Math.max(cl.radius + 10, Math.min(maxRayX, maxRayY));
        const desiredMaxR = Math.min(
          maxSafeR,
          cl.radius + 16 + Math.min(82, Math.max(44, cl.radius * 1.48))
        );
        const minOrbitR = Math.min(cl.radius + 12, desiredMaxR);
        const orbitR = minOrbitR + bandT * Math.max(0, desiredMaxR - minOrbitR);

        const tx = cl.x + cosA * orbitR;
        const ty = cl.y + sinA * orbitR;

        if (prefersReducedMotion) {
          v.x = tx;
          v.y = ty;
          v.vx = 0;
          v.vy = 0;
        } else {
          v.vx = (v.vx + (tx - v.x) * 0.045) * 0.82;
          v.vy = (v.vy + (ty - v.y) * 0.045) * 0.82;
          v.x += v.vx;
          v.y += v.vy;
        }
      }

      // 5. Curved luminous golden/burgundy flow arcs streaming from voters into cluster rings
      ctx.lineWidth = 1.05;
      for (let i = 0; i < list.length; i += 3) {
        const v = list[i];
        const isDimmed = activeBlocFilter !== null && v.blocId !== activeBlocFilter;
        if (isDimmed) continue;
        const pick = v.currentBallot[categoryId];
        const cl =
          pick === cFirst.id ? cFirst : pick === cSecond.id ? cSecond : cOthers;

        const dx = cl.x - v.x;
        const dy = cl.y - v.y;
        const dist = Math.hypot(dx, dy) || 1;
        const endX = cl.x - (dx / dist) * cl.radius;
        const endY = cl.y - (dy / dist) * cl.radius;
        const perpX = -dy / dist;
        const perpY = dx / dist;
        const bend = (i % 2 === 0 ? 1 : -1) * Math.min(28, dist * 0.24);
        const ctrlX = (v.x + endX) * 0.5 + perpX * bend;
        const ctrlY = (v.y + endY) * 0.5 + perpY * bend;

        ctx.beginPath();
        ctx.moveTo(v.x, v.y);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
        ctx.strokeStyle = cl.arcStroke;
        ctx.stroke();
      }

      // 6. Subtle golden-to-burgundy bridge filament between top 2 clusters
      if (cFirst && cSecond) {
        const gradBridge = ctx.createLinearGradient(cFirst.x, cFirst.y, cSecond.x, cSecond.y);
        gradBridge.addColorStop(0, 'rgba(246, 216, 122, 0.35)');
        gradBridge.addColorStop(1, 'rgba(217, 70, 95, 0.32)');
        ctx.save();
        ctx.strokeStyle = gradBridge;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(cFirst.x, cFirst.y);
        ctx.quadraticCurveTo(
          (cFirst.x + cSecond.x) * 0.5 + 14,
          (cFirst.y + cSecond.y) * 0.5 - 26,
          cSecond.x,
          cSecond.y
        );
        ctx.stroke();
        ctx.restore();
      }

      // 7. Draw all 200 luminous voter particles with soft halos
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        const pick = v.currentBallot[categoryId];
        const cl =
          pick === cFirst.id ? cFirst : pick === cSecond.id ? cSecond : cOthers;

        const isDimmed = activeBlocFilter !== null && v.blocId !== activeBlocFilter;
        const isSelected = selectedVoter?.id === v.id;
        const baseR = isSelected ? 5.2 : 2.4 + ((i * 13) % 16) / 10;
        const dotFill = activeBlocFilter !== null ? v.blocColor : cl.dotCore;

        if (!isDimmed && (i % 3 === 0 || isSelected)) {
          ctx.beginPath();
          ctx.arc(v.x, v.y, baseR * 2.1, 0, Math.PI * 2);
          ctx.fillStyle = activeBlocFilter !== null ? `${v.blocColor}33` : cl.dotGlow;
          ctx.globalAlpha = isSelected ? 0.65 : 0.25;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(v.x, v.y, baseR, 0, Math.PI * 2);
        ctx.fillStyle = dotFill;
        ctx.globalAlpha = isDimmed ? 0.12 : isSelected ? 1 : 0.92;
        ctx.fill();

        if (isSelected) {
          ctx.globalAlpha = 1;
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FFF2C2';
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // 8. Draw Glowing Nominee Cluster Rings & Crisp Centered Labels
      for (const cl of clusters) {
        ctx.beginPath();
        ctx.arc(cl.x, cl.y, cl.radius, 0, Math.PI * 2);
        ctx.fillStyle = cl.coreFill;
        ctx.fill();

        ctx.save();
        ctx.shadowColor = cl.ringStroke;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 1.65;
        ctx.strokeStyle = cl.ringStroke;
        ctx.beginPath();
        ctx.arc(cl.x, cl.y, cl.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(cl.x, cl.y, cl.radius - 4.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 242, 194, 0.12)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#F5EFE6';
        ctx.font = '700 11px "Plus Jakarta Sans", -apple-system, sans-serif';
        const words = cl.label.split(' ');
        if (cl.label.length > 14 && words.length >= 2) {
          const mid = Math.ceil(words.length / 2);
          const lineA = words.slice(0, mid).join(' ');
          const lineB = words.slice(mid).join(' ');
          ctx.fillText(lineA, cl.x, cl.y - 14);
          ctx.fillText(lineB, cl.x, cl.y - 2);
          ctx.fillStyle = cl.subTextColor;
          ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
          ctx.fillText(`${cl.count} Voters`, cl.x, cl.y + 12);
          ctx.fillText(`(${cl.pct}%)`, cl.x, cl.y + 25);
        } else {
          ctx.fillText(cl.label, cl.x, cl.y - 7);
          ctx.fillStyle = cl.subTextColor;
          ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
          ctx.fillText(`${cl.count} Voters`, cl.x, cl.y + 8);
          ctx.fillText(`(${cl.pct}%)`, cl.x, cl.y + 22);
        }
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [clusters, categoryId, dims, activeBlocFilter, selectedVoter]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    let nearest: SyntheticVoter | null = null;
    let bestDist = 26;
    for (const v of votersRef.current) {
      if (activeBlocFilter && v.blocId !== activeBlocFilter) continue;
      const d = Math.hypot(v.x - x, v.y - y);
      if (d < bestDist) {
        bestDist = d;
        nearest = v;
      }
    }
    setSelectedVoter(nearest);
  };

  const ballotWireEntries = useMemo(() => {
    const entries: Array<{
      key: string;
      roundNumber: number;
      phaseLabel: string;
      blocId: BlocId;
      blocName: string;
      blocColor: string;
      quote: string;
    }> = [];
    for (let r = roundIndex; r >= 0; r--) {
      const roundObj = replay.rounds[r];
      if (!roundObj) continue;
      for (const snap of roundObj.blocSnapshots) {
        if (activeBlocFilter && snap.blocId !== activeBlocFilter) continue;
        const bloc = getBloc(snap.blocId);
        entries.push({
          key: `R${roundObj.roundNumber}-${snap.blocId}`,
          roundNumber: roundObj.roundNumber,
          phaseLabel: roundObj.dateLabel,
          blocId: snap.blocId,
          blocName: bloc.name,
          blocColor: bloc.color,
          quote: snap.privateSecretBallot,
        });
      }
    }
    return entries;
  }, [replay.rounds, roundIndex, activeBlocFilter]);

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

  const categoryCalibrationRows = useMemo(() => {
    if (!sweepV10?.calibration || !sweepV11?.calibration || !sweepV12?.calibration) return [];
    return GLOBES_DATA.categories.map((cat) => {
      const c10 = sweepV10.calibration!.byCategory[cat.id];
      const c11 = sweepV11.calibration!.byCategory[cat.id];
      const c12 = sweepV12.calibration!.byCategory[cat.id];
      return {
        catId: cat.id,
        catShort: cat.shortName,
        mae10: c10?.maeVsKalshi ?? 0,
        mae11: c11?.maeVsKalshi ?? 0,
        mae12: c12?.maeVsKalshi ?? 0,
        brier12: c12?.brierVsKalshi ?? 0,
      };
    });
  }, [sweepV10, sweepV11, sweepV12]);

  const brierVal = sweepV12?.calibration?.overall?.brierVsKalshi ?? 0.0046;
  const inspectedBloc = selectedVoter
    ? getBloc(selectedVoter.blocId)
    : activeBlocFilter
    ? getBloc(activeBlocFilter)
    : null;
  const inspectedSnap = inspectedBloc
    ? currentRound.blocSnapshots.find((s) => s.blocId === inspectedBloc.id) ?? null
    : null;

  const leaderWinPct = activeWinProbs[topTwo.first.id] ?? 0;
  const mae10 = sweepV10?.calibration?.overall?.maeVsKalshi;
  const mae11 = sweepV11?.calibration?.overall?.maeVsKalshi;
  const mae12 = sweepV12?.calibration?.overall?.maeVsKalshi;

  return (
    <div className="flex flex-1 flex-col gap-6">
      {/* CHAPTER 04: VOTER SWARM · SEALED BALLOT CLUSTERS (HTML5 Canvas) */}
      <section
        id="section-voter-swarm"
        className="m3e-gala-swarm-card scroll-mt-28 flex shrink-0 flex-col overflow-hidden"
      >
        <div className="shrink-0 px-6 pt-5 pb-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
                04 · Inside the 200-Voter Screening Room
              </div>
              <h2 className="mt-0.5 text-[17px] font-semibold tracking-[-0.01em] text-[#F5EFE6]">
                Voter Swarm · Sealed Ballot Clusters
              </h2>
            </div>
            <span className="shrink-0 rounded-full border border-[rgba(212,175,55,0.24)] bg-[#211B16] px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#E5B94E] whitespace-nowrap">
              {voterCount} Voters · R{currentRound.roundNumber}
            </span>
          </div>

          {/* Educational Narrative Box for 200-Voter Swarm Canvas */}
          <div className="mt-3 rounded-xl border border-[rgba(218,179,98,0.16)] border-l-2 border-l-[#E5B94E]/75 bg-[#1D1813]/90 px-4 py-3 text-[13px] leading-relaxed text-[#D4C8B8]">
            <p className="max-w-[92ch]">
              <strong className="font-semibold text-[#F5EFE6]">
                What the swarm canvas shows &amp; why ballots clustered here:
              </strong>{' '}
              Each glowing particle represents one of{' '}
              <span className="font-mono-tabular text-[#F5EFE6]">{voterCount}</span> synthetic
              international film journalists voting in a single representative run of Round{' '}
              <span className="font-mono-tabular text-[#F5EFE6]">{currentRound.roundNumber}</span>{' '}
              ({currentRound.phaseName}). Notice why the ring&rsquo;s{' '}
              <span className="text-[#F5EFE6]">single-run vote share</span> (
              <span className="font-mono-tabular font-semibold text-[#F6D87A]">
                {coalitionStory.c1Pct}%
              </span>{' '}
              / {coalitionStory.c1Count} ballots for{' '}
              <strong className="text-[#F6D87A]">{topTwo.first.name}</strong>
              {topTwo.second ? (
                <>
                  {' '}
                  vs. <span className="font-mono-tabular">{coalitionStory.c2Pct}%</span> /{' '}
                  {coalitionStory.c2Count} ballots for{' '}
                  <span className="text-[#F5EFE6]">{topTwo.second.name}</span>
                </>
              ) : null}
              ) differs from the{' '}
              <span className="font-mono-tabular text-[#F5EFE6]">
                {leaderWinPct.toFixed(1)}%
              </span>{' '}
              Monte Carlo win probability above: in plurality voting, a leader that clears a
              consistent edge across fragmented ballots wins a much higher share of{' '}
              <span className="font-mono-tabular">N={trialCount}</span> repeated nights.{' '}
              {coalitionStory.firstTop.length > 0 && (
                <>
                  In this round, <strong className="text-[#F6D87A]">{topTwo.first.name}</strong>{' '}
                  draws its heaviest support from{' '}
                  <span className="text-[#F5EFE6]">
                    {coalitionStory.firstTop
                      .map((b) => `${b.name} (${b.count})`)
                      .join(' and ')}
                  </span>
                  {topTwo.second && coalitionStory.secondTop.length > 0 ? (
                    <>
                      , while <span className="text-[#F5EFE6]">{topTwo.second.name}</span> holds
                      ground via{' '}
                      <span className="text-[#E8DED0]">
                        {coalitionStory.secondTop
                          .map((b) => `${b.name} (${b.count})`)
                          .join(' and ')}
                      </span>
                    </>
                  ) : null}
                  .
                </>
              )}{' '}
              Click any voter dot or regional chip below to compare diplomatic{' '}
              <em>Public Buzz</em> against the candid <em>Secret Ballot</em>.
            </p>
          </div>

          {/* Interactive Regional Bloc Filter Chips + InfoTooltips */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {GLOBES_DATA.blocs.map((b) => {
              const active = activeBlocFilter === b.id;
              return (
                <div
                  key={b.id}
                  className={`m3e-morph-pill inline-flex items-center overflow-hidden ${
                    active
                      ? 'rounded-xl bg-[#E5B94E] text-[#1A140B] shadow-[0_0_12px_rgba(229,185,78,0.26)]'
                      : 'rounded-full border border-[rgba(212,175,55,0.18)] bg-[#211B16] text-[#C8B9A3] hover:bg-[#2C241D] hover:text-[#F5EFE6]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveBlocFilter(active ? null : b.id);
                      setSelectedVoter(null);
                    }}
                    className={`flex items-center gap-1 py-0.5 pl-2 pr-1 text-[11px] cursor-pointer ${
                      active ? 'font-bold' : 'font-medium'
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: active ? '#1A140B' : b.color }}
                    />
                    <span>{COMPACT_BLOC_LABELS[b.id]}</span>
                    <span
                      className={`font-mono-tabular text-[11px] ${
                        active ? 'text-[#2B1F0A]' : 'text-[#9E8F7D]'
                      }`}
                    >
                      ({b.voterCount})
                    </span>
                  </button>
                  <InfoTooltip
                    title={`${b.name} (${b.voterCount} voters)`}
                    content={
                      <div className="space-y-1">
                        <p>{b.neutralDescriptor}</p>
                        <p className="text-[11px] text-[#9E8F7D]">
                          Regions: {b.regions.join(' · ')}
                        </p>
                      </div>
                    }
                    ariaLabel={`About ${b.name} voting bloc`}
                    side="bottom"
                    align="center"
                    className={`pr-1.5 py-0.5 ${
                      active
                        ? 'text-[#2B1F0A] hover:text-[#1A140B]'
                        : 'text-[#9E8F7D] hover:text-[#E5B94E]'
                    }`}
                  >
                    <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </InfoTooltip>
                </div>
              );
            })}
          </div>
        </div>

        {/* Deep Velvet-Charcoal HTML5 Canvas (#16120E) */}
        <div
          ref={canvasWrapRef}
          className="relative h-[400px] w-full border-t border-[rgba(212,175,55,0.12)] bg-[#16120E]"
        >
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="block h-full w-full cursor-pointer"
            aria-label="Interactive 200-voter Golden Globes sealed ballot cluster swarm"
          />

          {!inspectedBloc && (
            <div className="pointer-events-none absolute right-4 bottom-3 rounded-full border border-[rgba(212,175,55,0.20)] bg-[#241E18]/92 px-3 py-1 text-[11px] font-medium text-[#D4C8B8] backdrop-blur-sm">
              Click any voter dot or bloc chip to compare Public Buzz vs. Secret Ballot
            </div>
          )}

          {/* Clickable Public Buzz vs. Secret Ballot Inspection Card */}
          {inspectedBloc && inspectedSnap && (
            <div className="m3e-shock-pulse absolute right-4 bottom-4 left-4 z-20 mx-auto max-w-[760px] rounded-xl border border-[#E5B94E]/45 bg-[#241E18]/98 p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.74)] backdrop-blur-md">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: inspectedBloc.color }}
                  />
                  <span className="truncate text-[12px] font-bold text-[#F5EFE6]">
                    {selectedVoter
                      ? `${selectedVoter.handle} (${selectedVoter.outletRegion})`
                      : `${inspectedBloc.name} (${inspectedBloc.voterCount} voters)`}
                  </span>
                  <span className="rounded-full border border-[#E5B94E]/35 bg-[#382B14] px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-[#F6D87A]">
                    R{currentRound.roundNumber}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedVoter(null);
                    setActiveBlocFilter(null);
                  }}
                  aria-label="Close voter inspector"
                  className="rounded-full p-1 text-[#B8AA98] hover:bg-[#2C241D] hover:text-[#F5EFE6] transition cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <p className="mt-1 text-[11px] leading-snug text-[#9E8F7D]">
                Information asymmetry: journalists speak diplomatically in public screenings, while
                private KPMG ballots stay hidden from peers.
              </p>

              <div className="mt-2 grid grid-cols-1 gap-2 text-[12px] sm:grid-cols-2">
                <div className="rounded-xl border border-[rgba(212,175,55,0.14)] bg-[#191511] p-2.5">
                  <div className="mb-1 flex items-center gap-1.5 font-eyebrow text-[11px] font-semibold text-[#B8AA98]">
                    <Eye className="h-3 w-3 shrink-0 text-[#C8B9A3]" />
                    <span>Public Buzz</span>
                  </div>
                  <p className="leading-snug text-[#E8DED0]">
                    “{selectedVoter ? selectedVoter.publicWhisper : inspectedSnap.publicBuzz}”
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5B94E]/30 bg-[#2A2113]/85 p-2.5">
                  <div className="mb-1 flex items-center gap-1.5 font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
                    <EyeOff className="h-3 w-3 shrink-0 text-[#E5B94E]" />
                    <span>Secret Ballot</span>
                  </div>
                  <p className="leading-snug text-[#FFF2C2]">
                    “{selectedVoter ? selectedVoter.privateNote : inspectedSnap.privateSecretBallot}”
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* CHAPTER 05: TABBED INTELLIGENCE PANEL */}
      <section id="section-ballot-wire" className="m3e-gala-card scroll-mt-28 flex min-h-[380px] flex-1 flex-col overflow-hidden">
        <div className="flex shrink-0 flex-wrap items-end justify-between gap-2 border-b border-[rgba(212,175,55,0.14)] px-6 pt-4">
          <div className="min-w-0">
            <div className="font-eyebrow text-[11px] font-semibold text-[#E5B94E]">05 · In Their Own Words &amp; Calibration</div>
            <div className="mt-1.5 flex items-center gap-5" role="tablist" aria-label="Intelligence views">
              <button
                id="tab-live-ballot-wire"
                role="tab"
                aria-selected={intelTab === 'wire'}
                type="button"
                onClick={() => setIntelTab('wire')}
                className={`relative pb-2.5 text-[14px] whitespace-nowrap transition cursor-pointer ${intelTab === 'wire' ? 'font-semibold text-[#F5EFE6]' : 'font-medium text-[#9E8F7D] hover:text-[#F5EFE6]'}`}
              >
                Live Ballot Wire
                {intelTab === 'wire' && (
                  <span className="absolute right-0 bottom-0 left-0 h-[2.5px] rounded-t-full bg-[#E5B94E] shadow-[0_0_8px_rgba(229,185,78,0.65)]" />
                )}
              </button>

              <div className="flex items-center gap-1 pb-2.5">
                <button
                  id="tab-v10-v12-diff"
                  role="tab"
                  aria-selected={intelTab === 'diff'}
                  type="button"
                  onClick={() => setIntelTab('diff')}
                  className={`relative pb-0 text-[14px] whitespace-nowrap transition cursor-pointer ${
                    intelTab === 'diff'
                      ? 'font-semibold text-[#F5EFE6]'
                      : 'font-medium text-[#9E8F7D] hover:text-[#F5EFE6]'
                  }`}
                >
                  Model Calibration
                  {intelTab === 'diff' && (
                    <span className="absolute right-0 -bottom-[11px] left-0 h-[2.5px] rounded-t-full bg-[#E5B94E] shadow-[0_0_8px_rgba(229,185,78,0.65)]" />
                  )}
                </button>
                <InfoTooltip
                  title="Model Calibration (v1.0 → v1.2)"
                  content="Tracks mechanistic model refinements across v1.0 (baseline), v1.1 (bloc & precursor weighting), and v1.2 (discourse & repeat-film rules) — tuned strictly without market-odds leakage."
                  ariaLabel="Explain Model Calibration versions v1.0 to v1.2"
                  side="top"
                  align="center"
                />
              </div>
            </div>
          </div>

          {/* Gleaming Gold-Trimmed Brier Seal Badge with InfoTooltip */}
          <div className="mb-2.5 shrink-0">
            <InfoTooltip
              title="v1.2 Pre-Lock Brier Distance"
              content="Brier distance vs. Kalshi across all 7 categories in the v1.2 N=100 Baseline Monte Carlo sweep (0.0000 = identical; lower = tighter alignment). Realized ceremony accuracy scores after Jan 10."
              side="top"
              align="right"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5B94E]/45 bg-gradient-to-b from-[#2E2414] to-[#1E170C] px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#F6D87A] shadow-[0_0_12px_rgba(229,185,78,0.14)] hover:border-[#E5B94E]/75"
            >
              <span className="h-2 w-2 rounded-full bg-gradient-to-br from-[#FFF2C2] to-[#B88420]" />
              <span>Brier {brierVal.toFixed(4)}</span>
              <Info className="h-3 w-3 shrink-0 text-[#E5B94E]" aria-hidden="true" />
            </InfoTooltip>
          </div>
        </div>

        {intelTab === 'wire' ? (
          <div className="space-y-4 px-6 py-4">
            {/* Educational Narrative Box for Live Ballot Wire */}
            <div className="rounded-xl border border-[rgba(218,179,98,0.16)] border-l-2 border-l-[#E5B94E]/75 bg-[#1D1813]/90 px-4 py-3 text-[13px] leading-relaxed text-[#D4C8B8]">
              <p className="max-w-[92ch]">
                <strong className="font-semibold text-[#F5EFE6]">
                  Why private ballots matter:
                </strong>{' '}
                These dispatches are AI-simulated deliberations from all 9 global voting blocs (not
                real KPMG leaks). To mirror real awards-season psychology, every bloc&rsquo;s{' '}
                <span className="text-[#F6D87A]">sealed ballot rationale</span> stays hidden from
                other agents in later rounds—preventing artificial groupthink while revealing the
                candid trade-offs behind the numbers above. In Round{' '}
                <span className="font-mono-tabular text-[#F5EFE6]">
                  {currentRound.roundNumber} ({currentRound.phaseName})
                </span>
                , voters are reacting to:{' '}
                <span className="text-[#E8DED0]">{currentRound.headline}</span>
              </p>
            </div>

            {newsShock !== 'NONE' && (
              <div className="m3e-shock-pulse rounded-xl border border-[#E5B94E]/45 bg-gradient-to-r from-[#4A121C] to-[#2B1713] px-4 py-2.5 text-[12px] text-[#FCEBD2]">
                <span className="font-semibold text-[#F6D87A]">⚡ Active What-If Shock (Pre-R3):</span>{' '}
                {activeShockMeta?.label ?? newsShock}
              </div>
            )}

            <div className="grid max-h-[620px] grid-cols-1 gap-3 overflow-y-auto pr-0.5 md:grid-cols-2">
              {ballotWireEntries.map((item) => (
                <article
                  key={item.key}
                  className="rounded-xl border border-[rgba(212,175,55,0.14)] bg-[#211B16] px-4 py-3.5 transition hover:border-[rgba(212,175,55,0.26)] hover:bg-[#26201A]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: item.blocColor }}
                      />
                      <div className="min-w-0">
                        <div
                          title={item.blocName}
                          className="text-[12.5px] font-semibold leading-snug text-[#E8DED0]"
                        >
                          {item.blocName}
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#9E8F7D]">
                          R{item.roundNumber} · {item.phaseLabel}
                        </div>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E5B94E]/35 bg-[#382B14] px-2 py-0.5 font-eyebrow text-[11px] font-semibold text-[#F6D87A]">
                      <Lock className="h-3 w-3 shrink-0 text-[#E5B94E]" />
                      SEALED
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#F5EFE6]">
                    “{item.quote}”
                  </p>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col px-6 py-4">
            {/* Educational Narrative Box for Model Calibration */}
            <div className="mb-4 rounded-xl border border-[rgba(218,179,98,0.16)] border-l-2 border-l-[#E5B94E]/75 bg-[#1D1813]/90 px-4 py-3 text-[13px] leading-relaxed text-[#D4C8B8]">
              <p className="max-w-[92ch]">
                <strong className="font-semibold text-[#F5EFE6]">
                  How calibration evolved without peeking at markets:
                </strong>{' '}
                This ledger compares three mechanistic versions of the simulation against external
                pre-lock Kalshi quotes using{' '}
                <span className="text-[#F5EFE6]">MAE (Mean Absolute Error in percentage points)</span>{' '}
                and <span className="text-[#F5EFE6]">Brier Distance</span> (lower is tighter
                alignment). Moving from <span className="font-mono-tabular">v1.0</span> (
                <span className="font-mono-tabular">{mae10?.toFixed(2) ?? '—'}pp</span>) →{' '}
                <span className="font-mono-tabular">v1.1</span> (
                <span className="font-mono-tabular">{mae11?.toFixed(2) ?? '—'}pp</span>) →{' '}
                <span className="font-mono-tabular">v1.2</span> (
                <strong className="font-mono-tabular text-[#10B981]">
                  {mae12?.toFixed(2) ?? '—'}pp
                </strong>
                , Brier <span className="font-mono-tabular text-[#F6D87A]">{brierVal.toFixed(4)}</span>
                ) sharpened accuracy solely by refining real-world electorate mechanics—regional
                bloc weights, festival precursor decay, screener completion, and anti-stunt /
                repeat-film rules—while maintaining strict zero-leak separation from betting odds.
              </p>
            </div>

            <div className="mb-3 flex flex-wrap shrink-0 items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono-tabular text-[11px] text-[#B8AA98]">
                <InfoTooltip
                  title="MAE (Mean Absolute Error in pp)"
                  content="Average absolute gap in percentage points (pp) between Swarm win probabilities and pre-lock Kalshi market prices across all 7 categories; lower = closer calibration."
                  label="MAE (pp):"
                  side="top"
                  align="left"
                  className="font-mono-tabular text-[11px] font-semibold text-[#D4C8B8]"
                />
                <span className="text-[#9E8F7D]">
                  {mae10?.toFixed(2)}pp → {mae11?.toFixed(2)}pp →{' '}
                </span>
                <strong className="text-[#10B981]">{mae12?.toFixed(2)}pp</strong>
              </div>

              <div className="flex rounded-full border border-[rgba(212,175,55,0.20)] bg-[#16120E] p-1 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setDiffSubView('contenders')}
                  className={`m3e-morph-pill rounded-full px-2.5 py-0.5 cursor-pointer ${
                    diffSubView === 'contenders'
                      ? 'bg-[#E5B94E] text-[#1A140B] font-bold'
                      : 'text-[#B8AA98] hover:text-[#F5EFE6]'
                  }`}
                >
                  Contenders
                </button>
                <button
                  type="button"
                  onClick={() => setDiffSubView('categories')}
                  className={`m3e-morph-pill rounded-full px-2.5 py-0.5 cursor-pointer ${
                    diffSubView === 'categories'
                      ? 'bg-[#E5B94E] text-[#1A140B] font-bold'
                      : 'text-[#B8AA98] hover:text-[#F5EFE6]'
                  }`}
                >
                  Per-Category
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {diffSubView === 'contenders' ? (
                <table className="w-full border-collapse text-left font-mono-tabular text-[11.5px]">
                  <thead>
                    <tr className="bg-[#211B16] font-eyebrow text-[11px] font-semibold text-[#B8AA98]">
                      <th className="rounded-l-xl py-2 pl-3">Contender</th>
                      <th className="py-2 text-right">v1.0</th>
                      <th className="py-2 text-right">v1.1</th>
                      <th className="py-2 text-right text-[#E5B94E]">v1.2</th>
                      <th className="rounded-r-xl py-2 pr-3 text-right">Kalshi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(212,175,55,0.08)]">
                    {diffRows.map((row) => (
                      <tr
                        key={`${row.catShort}-${row.nomName}`}
                        className="transition hover:bg-[#2C241D]/70"
                      >
                        <td className="py-2 pl-3 font-sans">
                          <div className="max-w-[165px] truncate text-[12px] font-semibold text-[#F5EFE6]">
                            {row.nomName}
                          </div>
                          <div className="text-[11px] text-[#9E8F7D]">{row.catShort}</div>
                        </td>
                        <td className="py-2 text-right text-[#9E8F7D] tabular-nums">
                          {row.p10.toFixed(1)}%
                        </td>
                        <td className="py-2 text-right text-[#B8AA98] tabular-nums">
                          {row.p11.toFixed(1)}%
                        </td>
                        <td className="py-2 text-right font-bold text-[#F6D87A] tabular-nums">
                          {row.p12.toFixed(1)}%
                        </td>
                        <td className="py-2 pr-3 text-right text-[#D8CBB8] tabular-nums">
                          {row.kalshi.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full border-collapse text-left font-mono-tabular text-[11.5px]">
                  <thead>
                    <tr className="bg-[#211B16] font-eyebrow text-[11px] font-semibold text-[#B8AA98]">
                      <th className="rounded-l-xl py-2 pl-3">Category</th>
                      <th className="py-2 text-right">v1.0 MAE</th>
                      <th className="py-2 text-right">v1.1 MAE</th>
                      <th className="py-2 text-right text-[#10B981]">v1.2 MAE</th>
                      <th className="rounded-r-xl py-2 pr-3 text-right text-[#E5B94E]">
                        <div className="flex justify-end">
                          <InfoTooltip
                            title="Category Brier Distance"
                            content="Mean squared probability error vs. pre-lock Kalshi market pricing for this category (0.0000 = identical; lower = closer)."
                            label="Brier"
                            side="top"
                            align="right"
                          />
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(212,175,55,0.08)]">
                    {categoryCalibrationRows.map((c) => (
                      <tr key={c.catId} className="transition hover:bg-[#2C241D]/70">
                        <td className="py-2 pl-3 font-sans text-[12px] font-semibold text-[#F5EFE6]">
                          {c.catShort}
                        </td>
                        <td className="py-2 text-right text-[#9E8F7D] tabular-nums">
                          {c.mae10.toFixed(2)}pp
                        </td>
                        <td className="py-2 text-right text-[#B8AA98] tabular-nums">
                          {c.mae11.toFixed(2)}pp
                        </td>
                        <td className="py-2 text-right font-bold text-[#10B981] tabular-nums">
                          {c.mae12.toFixed(2)}pp
                        </td>
                        <td className="py-2 pr-3 text-right font-semibold text-[#F6D87A] tabular-nums">
                          {c.brier12.toFixed(4)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
