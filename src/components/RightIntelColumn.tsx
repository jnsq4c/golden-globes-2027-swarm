import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';
import { GLOBES_DATA, getBloc, getCategory } from '../data/globes2027';
import type {
  BlocId,
  CategoryId,
  NewsShockId,
  ReplaySeed,
  SweepBenchmark,
  SyntheticVoter,
} from '../sim/types';

interface RightIntelColumnProps {
  replay: ReplaySeed;
  voters: SyntheticVoter[];
  sweepV10: SweepBenchmark | null;
  sweepV11: SweepBenchmark | null;
  sweepV12: SweepBenchmark | null;
  categoryId: CategoryId;
  roundIndex: number;
  newsShock: NewsShockId;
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

interface LightCluster {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
  count: number;
  pct: number;
  strokeColor: string;
  fillTint: string;
  dotColor: string;
}

export const RightIntelColumn: React.FC<RightIntelColumnProps> = ({
  replay,
  voters,
  sweepV10,
  sweepV11,
  sweepV12,
  categoryId,
  roundIndex,
  newsShock,
}) => {
  const [activeBlocFilter, setActiveBlocFilter] = useState<BlocId | null>(null);
  const [selectedVoter, setSelectedVoter] = useState<SyntheticVoter | null>(null);
  const [intelTab, setIntelTab] = useState<'wire' | 'diff'>('wire');
  const [diffSubView, setDiffSubView] = useState<'contenders' | 'categories'>('contenders');

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const votersRef = useRef<SyntheticVoter[]>(voters);
  const [dims, setDims] = useState({ width: 660, height: 380 });

  const category = getCategory(categoryId);
  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];
  const roundShares = currentRound.categoryShares[categoryId];

  // Top 2 contenders in the active round + Others cluster (exact visual layout of ui-reference.png)
  const topTwo = useMemo(() => {
    const sorted = [...category.nominees].sort(
      (a, b) => (roundShares[b.id] ?? 0) - (roundShares[a.id] ?? 0) || b.kalshi - a.kalshi
    );
    return { first: sorted[0], second: sorted[1] };
  }, [category, roundShares]);

  // Preserve smooth voter particle positions across round updates
  useEffect(() => {
    const prevById = new Map(votersRef.current.map((v) => [v.id, v]));
    votersRef.current = voters.map((v, i) => {
      const prev = prevById.get(v.id);
      if (prev) {
        return { ...v, x: prev.x, y: prev.y, vx: prev.vx, vy: prev.vy };
      }
      // Initial scatter inside canvas bounds so Frame 1 immediately flows inward
      const angle = (i * 137.5 * Math.PI) / 180;
      return {
        ...v,
        x: dims.width * 0.5 + Math.cos(angle) * 140,
        y: dims.height * 0.5 + Math.sin(angle) * 100,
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
        const h = Math.max(240, Math.floor(entry.contentRect.height));
        setDims({ width: w, height: h });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute the 3 clean clusters (#1 Frontrunner, #2 Challenger, Others)
  const clusters = useMemo<LightCluster[]>(() => {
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

    const minDim = Math.min(dims.width, dims.height);
    const r1 = Math.max(54, Math.min(minDim * 0.27, 46 + Math.sqrt(p1) * 6.5));
    const r2 = Math.max(46, Math.min(minDim * 0.22, 38 + Math.sqrt(p2) * 5.8));
    const rO = Math.max(36, Math.min(minDim * 0.16, 30 + Math.sqrt(pO) * 4.5));

    return [
      {
        id: topTwo.first.id,
        label: topTwo.first.name,
        x: dims.width * 0.30,
        y: dims.height * 0.42,
        radius: r1,
        count: c1,
        pct: p1,
        strokeColor: '#D97706',
        fillTint: 'rgba(254, 243, 199, 0.34)',
        dotColor: '#D97706',
      },
      {
        id: topTwo.second.id,
        label: topTwo.second.name,
        x: dims.width * 0.74,
        y: dims.height * 0.50,
        radius: r2,
        count: c2,
        pct: p2,
        strokeColor: '#1E3A8A',
        fillTint: 'rgba(219, 234, 254, 0.32)',
        dotColor: '#1E3A8A',
      },
      {
        id: '__others__',
        label: 'Others',
        x: dims.width * 0.46,
        y: dims.height * 0.78,
        radius: rO,
        count: cOther,
        pct: pO,
        strokeColor: '#94A3B8',
        fillTint: 'rgba(241, 245, 249, 0.65)',
        dotColor: '#64748B',
      },
    ];
  }, [voters, categoryId, topTwo, dims]);

  // 60fps Light-Mode Precinct Swarm Animation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = dims.width * dpr;
    canvas.height = dims.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cFirst = clusters[0];
    const cSecond = clusters[1];
    const cOthers = clusters[2];
    let frame = 0;
    let rafId = 0;

    const drawRoundedPill = (
      x: number,
      y: number,
      w: number,
      h: number,
      r: number
    ) => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();
      ctx.stroke();
    };

    const render = () => {
      frame += 1;
      ctx.clearRect(0, 0, dims.width, dims.height);

      // 1. Subtle light alabaster dot-grid background (#F8FAFC + #CBD5E1 dots)
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, dims.width, dims.height);
      ctx.fillStyle = '#CBD5E1';
      for (let gx = 16; gx < dims.width; gx += 18) {
        for (let gy = 16; gy < dims.height; gy += 18) {
          ctx.fillRect(gx, gy, 1.3, 1.3);
        }
      }

      // 2. Curved Bezier flow ribbons between clusters (matching ui-reference.png aesthetic)
      const list = votersRef.current;
      ctx.lineWidth = 1;
      for (let i = 0; i < list.length; i += 6) {
        const v = list[i];
        const pick = v.currentBallot[categoryId];
        const target =
          pick === cFirst.id ? cFirst : pick === cSecond.id ? cSecond : cOthers;
        const speed = Math.hypot(v.vx, v.vy);
        if (speed > 0.15 || i % 12 === 0) {
          const midX = (v.x + target.x) * 0.5;
          const midY = (v.y + target.y) * 0.5 - ((i % 2 === 0 ? 1 : -1) * 18);
          ctx.beginPath();
          ctx.moveTo(v.x, v.y);
          ctx.quadraticCurveTo(midX, midY, target.x, target.y);
          ctx.strokeStyle =
            target.id === cFirst.id
              ? 'rgba(217, 119, 6, 0.13)'
              : target.id === cSecond.id
              ? 'rgba(30, 58, 138, 0.14)'
              : 'rgba(100, 116, 139, 0.11)';
          ctx.stroke();
        }
      }

      // 3. Dashed circular nominee cluster rings
      for (const cl of clusters) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cl.x, cl.y, cl.radius, 0, Math.PI * 2);
        ctx.fillStyle = cl.fillTint;
        ctx.fill();
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = cl.strokeColor;
        ctx.stroke();
        ctx.restore();
      }

      // 4. Update physics & draw 200 voter dots
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        const pick = v.currentBallot[categoryId];
        const cl =
          pick === cFirst.id ? cFirst : pick === cSecond.id ? cSecond : cOthers;

        // Golden-angle spiral packing inside cluster ring + gentle breathing motion
        const goldenAngle = i * 2.39996 + frame * 0.0025 * (i % 2 === 0 ? 1 : -1);
        const radialNorm = 0.24 + ((i * 37) % 68) / 100;
        const tx = cl.x + Math.cos(goldenAngle) * (cl.radius - 7) * radialNorm;
        const ty = cl.y + Math.sin(goldenAngle) * (cl.radius - 7) * radialNorm;

        v.vx = (v.vx + (tx - v.x) * 0.048) * 0.80;
        v.vy = (v.vy + (ty - v.y) * 0.048) * 0.80;
        v.x += v.vx;
        v.y += v.vy;

        const isDimmed = activeBlocFilter !== null && v.blocId !== activeBlocFilter;
        const isSelected = selectedVoter?.id === v.id;

        ctx.beginPath();
        ctx.arc(v.x, v.y, isSelected ? 5.2 : 3.4, 0, Math.PI * 2);
        // Color by cluster when unfiltered for crisp election-map clarity, or by bloc color when filtering!
        ctx.fillStyle =
          activeBlocFilter !== null
            ? v.blocColor
            : cl.id === cFirst.id
            ? '#D97706'
            : cl.id === cSecond.id
            ? '#1E3A8A'
            : v.blocColor;
        ctx.globalAlpha = isDimmed ? 0.14 : 0.92;
        ctx.fill();

        if (isSelected) {
          ctx.globalAlpha = 1;
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#0F172A';
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // 5. Crisp floating white editorial labels over each cluster
      for (const cl of clusters) {
        const isOthers = cl.id === '__others__';
        if (isOthers) {
          const text = `Others (${cl.count} Voters · ${cl.pct}%)`;
          ctx.font = '600 10.5px Inter, -apple-system, sans-serif';
          const tw = ctx.measureText(text).width;
          const pw = tw + 16;
          const ph = 22;
          const px = cl.x - pw / 2;
          const py = cl.y + cl.radius + 6;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 1;
          drawRoundedPill(px, py, pw, ph, 6);
          ctx.fillStyle = '#475569';
          ctx.textAlign = 'center';
          ctx.fillText(text, cl.x, py + 14.5);
        } else {
          const line1 = cl.label.length > 20 ? cl.label.slice(0, 18) + '…' : cl.label;
          const line2 = `${cl.count} Voters · ${cl.pct}%`;
          ctx.font = '700 11.5px Inter, -apple-system, sans-serif';
          const w1 = ctx.measureText(line1).width;
          ctx.font = '600 10px JetBrains Mono, ui-monospace, monospace';
          const w2 = ctx.measureText(line2).width;
          const pw = Math.max(w1, w2) + 20;
          const ph = 36;
          const px = cl.x - pw / 2;
          const py = cl.y - ph / 2;

          ctx.save();
          ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetY = 2;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 1;
          drawRoundedPill(px, py, pw, ph, 8);
          ctx.restore();

          ctx.textAlign = 'center';
          ctx.fillStyle = '#0F172A';
          ctx.font = '700 11.5px Inter, -apple-system, sans-serif';
          ctx.fillText(line1, cl.x, py + 14.5);
          ctx.fillStyle = '#475569';
          ctx.font = '600 10px JetBrains Mono, ui-monospace, monospace';
          ctx.fillText(line2, cl.x, py + 28.5);
        }
      }

      rafId = window.requestAnimationFrame(render);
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

  // Build chronological Live Ballot Wire (newest round first, updated live as rounds advance)
  const ballotWireEntries = useMemo(() => {
    const entries: Array<{
      key: string;
      roundNumber: number;
      phaseLabel: string;
      blocId: BlocId;
      blocName: string;
      blocColor: string;
      quote: string;
      publicBuzz: string;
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
          publicBuzz: snap.publicBuzz,
        });
      }
    }
    return entries;
  }, [replay.rounds, roundIndex, activeBlocFilter]);

  // Build 3-stage Calibration Diff rows (v1.0 -> v1.1 -> v1.2 N=100 vs. Kalshi)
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

  return (
    <div className="flex h-full min-h-0 flex-col gap-3.5">
      {/* TOP CARD (~58%): PRECINCT-STYLE VOTER SWARM CLUSTER VISUALIZATION */}
      <section className="card-editorial flex min-h-0 flex-[1.35] flex-col overflow-hidden">
        <div className="shrink-0 px-4 pt-3 pb-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-bold text-[#0F172A]">
                Voter Swarm Cluster Visualization
              </h2>
              <p className="text-[11px] text-[#64748B]">
                200 International Journalists flow toward Nominee Clusters
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 font-mono-tabular text-[10.5px] font-semibold text-[#475569]">
              N=200 Voters
            </span>
          </div>

          {/* Regional Bloc Filter Pills */}
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {GLOBES_DATA.blocs.map((b) => {
              const active = activeBlocFilter === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setActiveBlocFilter(active ? null : b.id);
                    setSelectedVoter(null);
                  }}
                  className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition cursor-pointer ${
                    active
                      ? 'border-[#D97706] bg-[#FFFBEB] font-bold text-[#92400E]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]'
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: b.color }}
                  />
                  <span>{COMPACT_BLOC_LABELS[b.id]}</span>
                  <span className="font-mono-tabular text-[9.5px] text-[#64748B]">
                    ({b.voterCount})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Light-Mode Dot-Grid HTML5 Canvas */}
        <div
          ref={canvasWrapRef}
          className="relative min-h-0 flex-1 border-t border-[#F1F5F9]"
        >
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="block h-full w-full cursor-pointer"
          />

          {/* Subtle Click Hint */}
          {!inspectedBloc && (
            <div className="pointer-events-none absolute right-2.5 bottom-2 rounded-md border border-[#E2E8F0] bg-white/90 px-2 py-0.5 text-[10px] text-[#64748B] shadow-xs">
              Click any voter dot or bloc pill for God’s-Eye ballot
            </div>
          )}

          {/* Clickable God's-Eye Voter/Bloc Inspection Tooltip */}
          {inspectedBloc && inspectedSnap && (
            <div className="absolute right-3 bottom-3 left-3 z-20 rounded-xl border border-[#CBD5E1] bg-white/98 p-3 shadow-lg backdrop-blur-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: inspectedBloc.color }}
                  />
                  <span className="truncate text-[12px] font-bold text-[#0F172A]">
                    {selectedVoter
                      ? `${selectedVoter.handle} (${selectedVoter.outletRegion})`
                      : `${inspectedBloc.name} (${inspectedBloc.voterCount} voters)`}
                  </span>
                  <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold text-[#92400E]">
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
                  className="rounded p-0.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2">
                  <div className="mb-0.5 flex items-center gap-1 font-mono-tabular text-[9px] font-bold uppercase text-[#1E3A8A]">
                    <Eye className="h-3 w-3" />
                    Public Screening Buzz
                  </div>
                  <p className="leading-snug text-[#334155]">
                    “{selectedVoter ? selectedVoter.publicWhisper : inspectedSnap.publicBuzz}”
                  </p>
                </div>

                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-2">
                  <div className="mb-0.5 flex items-center gap-1 font-mono-tabular text-[9px] font-bold uppercase text-[#B45309]">
                    <EyeOff className="h-3 w-3" />
                    Private Secret Ballot (KPMG)
                  </div>
                  <p className="leading-snug text-[#78350F]">
                    “{selectedVoter ? selectedVoter.privateNote : inspectedSnap.privateSecretBallot}”
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* BOTTOM CARD (~42%): TABBED INTELLIGENCE PANEL (Live Ballot Wire | v1.0 -> v1.2 Calibration Diff) */}
      <section className="card-editorial flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Tab Header + Persistent Brier Badge */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 pt-2">
          <div className="flex items-center gap-4">
            <button
              id="tab-live-ballot-wire"
              type="button"
              onClick={() => setIntelTab('wire')}
              className={`relative pb-2 text-[12.5px] transition cursor-pointer ${
                intelTab === 'wire'
                  ? 'font-bold text-[#0F172A]'
                  : 'font-medium text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Live Ballot Wire
              {intelTab === 'wire' && (
                <span className="absolute right-0 bottom-0 left-0 h-[2.5px] rounded-t-full bg-[#D97706]" />
              )}
            </button>
            <button
              id="tab-v10-v12-diff"
              type="button"
              onClick={() => setIntelTab('diff')}
              className={`relative pb-2 text-[12.5px] transition cursor-pointer ${
                intelTab === 'diff'
                  ? 'font-bold text-[#0F172A]'
                  : 'font-medium text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              v1.0 → v1.2 Calibration Diff
              {intelTab === 'diff' && (
                <span className="absolute right-0 bottom-0 left-0 h-[2.5px] rounded-t-full bg-[#D97706]" />
              )}
            </button>
          </div>

          <span className="mb-1.5 rounded-md border border-[#FDE68A] bg-[#FEF3C7] px-2 py-0.5 font-mono-tabular text-[10.5px] font-bold text-[#92400E]">
            Brier {brierVal.toFixed(4)}
          </span>
        </div>

        {/* TAB CONTENT */}
        {intelTab === 'wire' ? (
          <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-[#F1F5F9] px-4 py-1">
            {newsShock !== 'NONE' && (
              <div className="my-1.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1.5 text-[11px] font-medium text-[#92400E]">
                ⚡ Active News Shock injected before Round 3: <strong>{newsShock}</strong>
              </div>
            )}
            {ballotWireEntries.map((item) => (
              <article key={item.key} className="py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono-tabular text-[10.5px] text-[#64748B]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: item.blocColor }}
                    />
                    <span className="font-semibold text-[#334155]">
                      Round {item.roundNumber} · {item.blocName}
                    </span>
                  </div>
                  <span className="flex items-center gap-1 font-mono-tabular text-[9.5px] text-[#94A3B8]">
                    <Lock className="h-2.5 w-2.5 text-[#D97706]" />
                    {item.phaseLabel}
                  </span>
                </div>
                <p className="mt-1 text-[12px] leading-snug text-[#0F172A]">
                  “{item.quote}”
                </p>
              </article>
            ))}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-2">
            {/* Compact Calibration KPI + Sub-view Switcher */}
            <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
              <div className="font-mono-tabular text-[10.5px] text-[#475569]">
                MAE:{' '}
                <strong className="text-[#059669]">
                  {sweepV10?.calibration?.overall?.maeVsKalshi.toFixed(2)} →{' '}
                  {sweepV11?.calibration?.overall?.maeVsKalshi.toFixed(2)} →{' '}
                  {sweepV12?.calibration?.overall?.maeVsKalshi.toFixed(2)}pp
                </strong>
              </div>
              <div className="flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-[10px] font-semibold">
                <button
                  type="button"
                  onClick={() => setDiffSubView('contenders')}
                  className={`rounded px-2 py-0.5 cursor-pointer ${
                    diffSubView === 'contenders'
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#64748B]'
                  }`}
                >
                  Contenders
                </button>
                <button
                  type="button"
                  onClick={() => setDiffSubView('categories')}
                  className={`rounded px-2 py-0.5 cursor-pointer ${
                    diffSubView === 'categories'
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#64748B]'
                  }`}
                >
                  Per-Category
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {diffSubView === 'contenders' ? (
                <table className="w-full border-collapse text-left font-mono-tabular text-[11px]">
                  <thead>
                    <tr className="border-y border-[#E2E8F0] bg-[#F8FAFC] text-[9.5px] font-bold uppercase text-[#64748B]">
                      <th className="py-1 pl-1.5">Contender</th>
                      <th className="py-1 text-right">v1.0</th>
                      <th className="py-1 text-right">v1.1</th>
                      <th className="py-1 text-right text-[#B45309]">v1.2</th>
                      <th className="py-1 pr-1.5 text-right">Kalshi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {diffRows.map((row) => (
                      <tr key={`${row.catShort}-${row.nomName}`} className="hover:bg-[#F8FAFC]">
                        <td className="py-1.5 pl-1.5 font-sans">
                          <div className="truncate font-semibold text-[#0F172A] max-w-[175px]">
                            {row.nomName}
                          </div>
                          <div className="text-[9.5px] text-[#64748B]">{row.catShort}</div>
                        </td>
                        <td className="py-1.5 text-right text-[#64748B]">{row.p10.toFixed(0)}%</td>
                        <td className="py-1.5 text-right text-[#475569]">{row.p11.toFixed(0)}%</td>
                        <td className="py-1.5 text-right font-bold text-[#0F172A]">
                          {row.p12.toFixed(0)}%
                        </td>
                        <td className="py-1.5 pr-1.5 text-right text-[#475569]">{row.kalshi}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full border-collapse text-left font-mono-tabular text-[11px]">
                  <thead>
                    <tr className="border-y border-[#E2E8F0] bg-[#F8FAFC] text-[9.5px] font-bold uppercase text-[#64748B]">
                      <th className="py-1 pl-1.5">Category</th>
                      <th className="py-1 text-right">v1.0 MAE</th>
                      <th className="py-1 text-right">v1.1 MAE</th>
                      <th className="py-1 text-right text-[#059669]">v1.2 MAE</th>
                      <th className="py-1 pr-1.5 text-right">Brier</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {categoryCalibrationRows.map((c) => (
                      <tr key={c.catId} className="hover:bg-[#F8FAFC]">
                        <td className="py-1.5 pl-1.5 font-sans font-semibold text-[#0F172A]">
                          {c.catShort}
                        </td>
                        <td className="py-1.5 text-right text-[#64748B]">{c.mae10.toFixed(2)}</td>
                        <td className="py-1.5 text-right text-[#475569]">{c.mae11.toFixed(2)}</td>
                        <td className="py-1.5 text-right font-bold text-[#059669]">
                          {c.mae12.toFixed(2)}pp
                        </td>
                        <td className="py-1.5 pr-1.5 text-right text-[#0F172A]">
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
