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

interface TonalCluster {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
  count: number;
  pct: number;
  innerColor: string;
  outerColor: string;
  dotColor: string;
  ribbonColor: string;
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
  const [dims, setDims] = useState({ width: 660, height: 370 });

  const category = getCategory(categoryId);
  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];
  const roundShares = currentRound.categoryShares[categoryId];

  const topTwo = useMemo(() => {
    const sorted = [...category.nominees].sort(
      (a, b) => (roundShares[b.id] ?? 0) - (roundShares[a.id] ?? 0) || b.kalshi - a.kalshi
    );
    return { first: sorted[0], second: sorted[1] };
  }, [category, roundShares]);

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

  const clusters = useMemo<TonalCluster[]>(() => {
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
    const r1 = Math.max(58, Math.min(minDim * 0.29, 48 + Math.sqrt(p1) * 6.8));
    const r2 = Math.max(48, Math.min(minDim * 0.23, 40 + Math.sqrt(p2) * 5.8));
    const rO = Math.max(38, Math.min(minDim * 0.17, 32 + Math.sqrt(pO) * 4.6));

    return [
      {
        id: topTwo.first.id,
        label: topTwo.first.name,
        x: dims.width * 0.30,
        y: dims.height * 0.42,
        radius: r1,
        count: c1,
        pct: p1,
        innerColor: 'rgba(255, 224, 178, 0.78)',
        outerColor: 'rgba(255, 224, 178, 0.22)',
        dotColor: '#C96A00',
        ribbonColor: 'rgba(201, 106, 0, 0.16)',
      },
      {
        id: topTwo.second.id,
        label: topTwo.second.name,
        x: dims.width * 0.74,
        y: dims.height * 0.49,
        radius: r2,
        count: c2,
        pct: p2,
        innerColor: 'rgba(229, 222, 255, 0.84)',
        outerColor: 'rgba(229, 222, 255, 0.24)',
        dotColor: '#3B28A8',
        ribbonColor: 'rgba(59, 40, 168, 0.16)',
      },
      {
        id: '__others__',
        label: 'Others',
        x: dims.width * 0.47,
        y: dims.height * 0.79,
        radius: rO,
        count: cOther,
        pct: pO,
        innerColor: 'rgba(231, 217, 197, 0.78)',
        outerColor: 'rgba(231, 217, 197, 0.24)',
        dotColor: '#8A7968',
        ribbonColor: 'rgba(138, 121, 104, 0.15)',
      },
    ];
  }, [voters, categoryId, topTwo, dims]);

  // 60fps Material 3 Expressive Warm Tonal Swarm Canvas Loop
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

    const render = () => {
      frame += 1;
      ctx.clearRect(0, 0, dims.width, dims.height);

      // 1. Warm Cream Tonal Surface (#FBF7F0)
      ctx.fillStyle = '#FBF7F0';
      ctx.fillRect(0, 0, dims.width, dims.height);

      // 2. Curved Bezier flow arcs connecting voters into tonal clusters
      const list = votersRef.current;
      ctx.lineWidth = 1.1;
      for (let i = 0; i < list.length; i += 6) {
        const v = list[i];
        const pick = v.currentBallot[categoryId];
        const target =
          pick === cFirst.id ? cFirst : pick === cSecond.id ? cSecond : cOthers;
        const speed = Math.hypot(v.vx, v.vy);
        if (speed > 0.12 || i % 12 === 0) {
          const midX = (v.x + target.x) * 0.5;
          const midY = (v.y + target.y) * 0.5 - ((i % 2 === 0 ? 1 : -1) * 20);
          ctx.beginPath();
          ctx.moveTo(v.x, v.y);
          ctx.quadraticCurveTo(midX, midY, target.x, target.y);
          ctx.strokeStyle = target.ribbonColor;
          ctx.stroke();
        }
      }

      // 3. Soft Radial Tonal Circles (M3 Expressive — no harsh wireframe borders)
      for (const cl of clusters) {
        const grad = ctx.createRadialGradient(
          cl.x,
          cl.y,
          cl.radius * 0.12,
          cl.x,
          cl.y,
          cl.radius
        );
        grad.addColorStop(0, cl.innerColor);
        grad.addColorStop(1, cl.outerColor);
        ctx.beginPath();
        ctx.arc(cl.x, cl.y, cl.radius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      }

      // 4. Update physics & draw 200 color-coded voter dots
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        const pick = v.currentBallot[categoryId];
        const cl =
          pick === cFirst.id ? cFirst : pick === cSecond.id ? cSecond : cOthers;

        const goldenAngle = i * 2.39996 + frame * 0.0025 * (i % 2 === 0 ? 1 : -1);
        const radialNorm = 0.25 + ((i * 37) % 68) / 100;
        const tx = cl.x + Math.cos(goldenAngle) * (cl.radius - 7) * radialNorm;
        const ty = cl.y + Math.sin(goldenAngle) * (cl.radius - 7) * radialNorm;

        v.vx = (v.vx + (tx - v.x) * 0.048) * 0.80;
        v.vy = (v.vy + (ty - v.y) * 0.048) * 0.80;
        v.x += v.vx;
        v.y += v.vy;

        const isDimmed = activeBlocFilter !== null && v.blocId !== activeBlocFilter;
        const isSelected = selectedVoter?.id === v.id;

        ctx.beginPath();
        ctx.arc(v.x, v.y, isSelected ? 5.2 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle =
          activeBlocFilter !== null
            ? v.blocColor
            : cl.id === cFirst.id
            ? '#C96A00'
            : cl.id === cSecond.id
            ? '#3B28A8'
            : v.blocColor;
        ctx.globalAlpha = isDimmed ? 0.14 : 0.92;
        ctx.fill();

        if (isSelected) {
          ctx.globalAlpha = 1;
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#1E1B16';
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // 5. Floating Crisp White M3E Pill Summary Labels
      for (const cl of clusters) {
        const line1 = cl.label.length > 18 ? cl.label.slice(0, 16) + '…' : cl.label;
        const line2 = `${cl.count} Voters (${cl.pct}%)`;
        ctx.font = '700 11.5px "Roboto Flex", -apple-system, sans-serif';
        const w1 = ctx.measureText(line1).width;
        ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
        const w2 = ctx.measureText(line2).width;
        const pw = Math.max(w1, w2) + 22;
        const ph = 38;
        const px = cl.x - pw / 2;
        const py = cl.y - ph / 2;

        ctx.save();
        ctx.shadowColor = 'rgba(74, 36, 0, 0.10)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 3;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 14);
        ctx.fill();
        ctx.restore();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#1E1B16';
        ctx.font = '700 11.5px "Roboto Flex", -apple-system, sans-serif';
        ctx.fillText(line1, cl.x, py + 15);
        ctx.fillStyle = '#61584D';
        ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(line2, cl.x, py + 29);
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

  return (
    <div className="flex h-full min-h-0 flex-col gap-3.5">
      {/* TOP CARD (~58%): M3E WARM TONAL VOTER SWARM CLUSTER VISUALIZATION */}
      <section className="m3e-swarm-card flex min-h-0 flex-[1.35] flex-col overflow-hidden">
        <div className="shrink-0 px-5 pt-3.5 pb-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-bold text-[#1E1B16]">
                Voter Swarm Cluster Visualization
              </h2>
              <p className="text-[11px] text-[#61584D]">
                200 International Journalists flow toward Nominee Clusters
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-[#EFE4D4] px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#4A4137]">
              N=200
            </span>
          </div>

          {/* Interactive M3E Regional Bloc Filter Chips */}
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
                  className={`m3e-morph-pill flex items-center gap-1 px-2.5 py-0.5 text-[10.5px] font-semibold cursor-pointer ${
                    active
                      ? 'rounded-xl bg-[#3B28A8] text-white shadow-xs'
                      : 'rounded-full bg-[#EFE4D4] text-[#4A4137] hover:bg-[#E7D9C5]'
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: active ? '#FFE0B2' : b.color }}
                  />
                  <span>{COMPACT_BLOC_LABELS[b.id]}</span>
                  <span
                    className={`font-mono-tabular text-[9.5px] ${
                      active ? 'text-[#E5DEFF]' : 'text-[#61584D]'
                    }`}
                  >
                    ({b.voterCount})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Warm Tonal HTML5 Canvas */}
        <div ref={canvasWrapRef} className="relative min-h-0 flex-1">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="block h-full w-full cursor-pointer"
          />

          {!inspectedBloc && (
            <div className="pointer-events-none absolute right-3 bottom-2.5 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-medium text-[#61584D] shadow-xs">
              Click any voter dot or bloc chip for God’s-Eye ballot
            </div>
          )}

          {/* Clickable God's-Eye Voter/Bloc Inspection Card */}
          {inspectedBloc && inspectedSnap && (
            <div className="absolute right-3.5 bottom-3 left-3.5 z-20 rounded-2xl border border-[#DFD2BE] bg-white/98 p-3 shadow-lg backdrop-blur-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: inspectedBloc.color }}
                  />
                  <span className="truncate text-[12px] font-bold text-[#1E1B16]">
                    {selectedVoter
                      ? `${selectedVoter.handle} (${selectedVoter.outletRegion})`
                      : `${inspectedBloc.name} (${inspectedBloc.voterCount} voters)`}
                  </span>
                  <span className="rounded-full bg-[#E5DEFF] px-2 py-0.5 font-mono-tabular text-[9px] font-bold text-[#3B28A8]">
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
                  className="rounded-full p-1 text-[#61584D] hover:bg-[#F4ECE0] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-xl bg-[#F4ECE0] p-2">
                  <div className="mb-0.5 flex items-center gap-1 font-mono-tabular text-[9px] font-bold uppercase text-[#3B28A8]">
                    <Eye className="h-3 w-3" />
                    Public Screening Buzz
                  </div>
                  <p className="leading-snug text-[#1E1B16]">
                    “{selectedVoter ? selectedVoter.publicWhisper : inspectedSnap.publicBuzz}”
                  </p>
                </div>

                <div className="rounded-xl bg-[#FFF5E4] p-2">
                  <div className="mb-0.5 flex items-center gap-1 font-mono-tabular text-[9px] font-bold uppercase text-[#C96A00]">
                    <EyeOff className="h-3 w-3" />
                    Private Secret Ballot (KPMG)
                  </div>
                  <p className="leading-snug text-[#4A2400]">
                    “{selectedVoter ? selectedVoter.privateNote : inspectedSnap.privateSecretBallot}”
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* BOTTOM CARD (~42%): TABBED INTELLIGENCE PANEL (Live Ballot Wire | v1.0 -> v1.2 Diff) */}
      <section className="m3e-card flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#EFE4D4] px-5 pt-2.5">
          <div className="flex items-center gap-5">
            <button
              id="tab-live-ballot-wire"
              type="button"
              onClick={() => setIntelTab('wire')}
              className={`relative pb-2 text-[12.5px] transition cursor-pointer ${
                intelTab === 'wire'
                  ? 'font-bold text-[#1E1B16]'
                  : 'font-medium text-[#61584D] hover:text-[#1E1B16]'
              }`}
            >
              Live Ballot Wire
              {intelTab === 'wire' && (
                <span className="absolute right-0 bottom-0 left-0 h-[3px] rounded-t-full bg-[#C96A00]" />
              )}
            </button>
            <button
              id="tab-v10-v12-diff"
              type="button"
              onClick={() => setIntelTab('diff')}
              className={`relative pb-2 text-[12.5px] transition cursor-pointer ${
                intelTab === 'diff'
                  ? 'font-bold text-[#1E1B16]'
                  : 'font-medium text-[#61584D] hover:text-[#1E1B16]'
              }`}
            >
              v1.0 → v1.2 Diff
              {intelTab === 'diff' && (
                <span className="absolute right-0 bottom-0 left-0 h-[3px] rounded-t-full bg-[#C96A00]" />
              )}
            </button>
          </div>

          <span className="mb-1.5 rounded-full bg-[#FFE0B2] px-2.5 py-0.5 font-mono-tabular text-[10.5px] font-bold text-[#4A2400]">
            Brier {brierVal.toFixed(4)}
          </span>
        </div>

        {intelTab === 'wire' ? (
          <div className="min-h-0 flex-1 overflow-y-auto space-y-2 px-4 py-2.5">
            {newsShock !== 'NONE' && (
              <div className="rounded-2xl bg-[#FFE0B2]/75 px-3 py-2 text-[11px] font-semibold text-[#4A2400]">
                ⚡ Active News Shock injected before Round 3: <strong>{newsShock}</strong>
              </div>
            )}
            {ballotWireEntries.map((item) => (
              <article key={item.key} className="m3e-quote-card px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono-tabular text-[10.5px]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: item.blocColor }}
                    />
                    <span className="font-bold text-[#4A2400]">
                      Round {item.roundNumber} · {item.blocName}
                    </span>
                  </div>
                  <span className="flex items-center gap-1 font-mono-tabular text-[9.5px] text-[#61584D]">
                    <Lock className="h-2.5 w-2.5 text-[#C96A00]" />
                    {item.phaseLabel}
                  </span>
                </div>
                <p className="mt-1 text-[11.5px] leading-snug text-[#1E1B16]">
                  “{item.quote}”
                </p>
              </article>
            ))}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-2.5">
            <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
              <div className="font-mono-tabular text-[10.5px] text-[#61584D]">
                MAE:{' '}
                <strong className="text-[#15803D]">
                  {sweepV10?.calibration?.overall?.maeVsKalshi.toFixed(2)} →{' '}
                  {sweepV11?.calibration?.overall?.maeVsKalshi.toFixed(2)} →{' '}
                  {sweepV12?.calibration?.overall?.maeVsKalshi.toFixed(2)}pp
                </strong>
              </div>
              <div className="flex rounded-full bg-[#EFE4D4] p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setDiffSubView('contenders')}
                  className={`rounded-full px-2.5 py-0.5 cursor-pointer ${
                    diffSubView === 'contenders'
                      ? 'bg-[#3B28A8] text-white'
                      : 'text-[#61584D]'
                  }`}
                >
                  Contenders
                </button>
                <button
                  type="button"
                  onClick={() => setDiffSubView('categories')}
                  className={`rounded-full px-2.5 py-0.5 cursor-pointer ${
                    diffSubView === 'categories'
                      ? 'bg-[#3B28A8] text-white'
                      : 'text-[#61584D]'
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
                    <tr className="rounded-lg bg-[#F4ECE0] text-[9.5px] font-bold uppercase text-[#61584D]">
                      <th className="py-1.5 pl-2">Contender</th>
                      <th className="py-1.5 text-right">v1.0</th>
                      <th className="py-1.5 text-right">v1.1</th>
                      <th className="py-1.5 text-right text-[#C96A00]">v1.2</th>
                      <th className="py-1.5 pr-2 text-right">Kalshi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F4ECE0]">
                    {diffRows.map((row) => (
                      <tr key={`${row.catShort}-${row.nomName}`} className="hover:bg-[#FBF7F0]">
                        <td className="py-1.5 pl-2 font-sans">
                          <div className="truncate font-bold text-[#1E1B16] max-w-[170px]">
                            {row.nomName}
                          </div>
                          <div className="text-[9.5px] text-[#61584D]">{row.catShort}</div>
                        </td>
                        <td className="py-1.5 text-right text-[#8A7E70]">{row.p10.toFixed(0)}%</td>
                        <td className="py-1.5 text-right text-[#61584D]">{row.p11.toFixed(0)}%</td>
                        <td className="py-1.5 text-right font-extrabold text-[#1E1B16]">
                          {row.p12.toFixed(0)}%
                        </td>
                        <td className="py-1.5 pr-2 text-right text-[#61584D]">{row.kalshi}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full border-collapse text-left font-mono-tabular text-[11px]">
                  <thead>
                    <tr className="rounded-lg bg-[#F4ECE0] text-[9.5px] font-bold uppercase text-[#61584D]">
                      <th className="py-1.5 pl-2">Category</th>
                      <th className="py-1.5 text-right">v1.0</th>
                      <th className="py-1.5 text-right">v1.1</th>
                      <th className="py-1.5 text-right text-[#15803D]">v1.2 MAE</th>
                      <th className="py-1.5 pr-2 text-right">Brier</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F4ECE0]">
                    {categoryCalibrationRows.map((c) => (
                      <tr key={c.catId} className="hover:bg-[#FBF7F0]">
                        <td className="py-1.5 pl-2 font-sans font-bold text-[#1E1B16]">
                          {c.catShort}
                        </td>
                        <td className="py-1.5 text-right text-[#8A7E70]">{c.mae10.toFixed(2)}</td>
                        <td className="py-1.5 text-right text-[#61584D]">{c.mae11.toFixed(2)}</td>
                        <td className="py-1.5 text-right font-extrabold text-[#15803D]">
                          {c.mae12.toFixed(2)}pp
                        </td>
                        <td className="py-1.5 pr-2 text-right text-[#1E1B16]">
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
