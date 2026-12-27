import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Flame,
  GitCompareArrows,
  Scale,
  ShieldCheck,
  Sliders,
  Zap,
} from 'lucide-react';
import { GLOBES_DATA, getCategory, getScenario } from '../data/globes2027';
import { NEWS_SHOCK_OPTIONS, computeContrarianEdge } from '../sim/engine';
import type {
  CategoryId,
  NewsShockId,
  ReplaySeed,
  ScenarioId,
  SweepBenchmark,
} from '../sim/types';

interface ScorecardPanelProps {
  replay: ReplaySeed;
  sweepV10: SweepBenchmark | null;
  sweepV11: SweepBenchmark | null;
  sweepV12: SweepBenchmark | null;
  categoryId: CategoryId;
  onSelectCategory: (id: CategoryId) => void;
  scenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  roundIndex: number;
  isLiveLoading: boolean;
  newsShock: NewsShockId;
}

export const ScorecardPanel: React.FC<ScorecardPanelProps> = ({
  replay,
  sweepV10,
  sweepV11,
  sweepV12,
  categoryId,
  onSelectCategory,
  scenarioId,
  onSelectScenario,
  roundIndex,
  isLiveLoading,
  newsShock,
}) => {
  const [panelTab, setPanelTab] = useState<'odds' | 'diff'>('odds');
  const [diffSubView, setDiffSubView] = useState<'contenders' | 'categories'>('contenders');

  const category = getCategory(categoryId);
  const scenario = getScenario(scenarioId);
  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];
  const activeShockMeta = NEWS_SHOCK_OPTIONS.find((s) => s.id === newsShock);

  // Use N=100 v1.2 Sweep for Baseline + NONE shock; use dynamic scenarioWinProbs for stress tests or injected news shocks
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

  const roundShares = currentRound.categoryShares[categoryId];

  const sortedNominees = useMemo(() => {
    return [...category.nominees].sort((a, b) => {
      const aw = activeWinProbs[a.id] ?? 0;
      const bw = activeWinProbs[b.id] ?? 0;
      if (bw !== aw) return bw - aw;
      return b.kalshi - a.kalshi;
    });
  }, [category, activeWinProbs]);

  const contrarianEdge = useMemo(
    () => computeContrarianEdge(categoryId, activeWinProbs),
    [categoryId, activeWinProbs]
  );

  const edgeNom = category.nominees.find((n) => n.id === contrarianEdge.nomineeId);
  const isPositiveEdge = contrarianEdge.deltaVsKalshi >= 0;

  // Build 3-stage diff rows (v1.0 N=20 -> v1.1 N=20 -> v1.2 N=100 vs. Kalshi)
  const diffRows = useMemo(() => {
    if (!sweepV10 || !sweepV11 || !sweepV12) return [];
    const rows: Array<{
      catId: CategoryId;
      catShort: string;
      nomId: string;
      nomName: string;
      p10: number;
      p11: number;
      p12: number;
      kalshi: number;
      edge10: number;
      edge11: number;
      edge12: number;
      narrowed: boolean;
    }> = [];

    for (const cat of GLOBES_DATA.categories) {
      const win10 = sweepV10.categories[cat.id]?.winPct ?? {};
      const win11 = sweepV11.categories[cat.id]?.winPct ?? {};
      const win12 = sweepV12.categories[cat.id]?.winPct ?? {};

      // Pick top 2 by max(v10, v11, v12, kalshi) — plus Project Hail Mary in Picture (M/C) so the 20%->fixed drop is visible
      const ranked = [...cat.nominees]
        .sort(
          (a, b) =>
            Math.max(win10[b.id] ?? 0, win11[b.id] ?? 0, win12[b.id] ?? 0, b.kalshi) -
            Math.max(win10[a.id] ?? 0, win11[a.id] ?? 0, win12[a.id] ?? 0, a.kalshi)
        )
        .slice(0, cat.id === 'picture-comedy' ? 3 : 2);

      for (const nom of ranked) {
        const p10 = win10[nom.id] ?? 0;
        const p11 = win11[nom.id] ?? 0;
        const p12 = win12[nom.id] ?? 0;
        const edge10 = Number((p10 - nom.kalshi).toFixed(1));
        const edge11 = Number((p11 - nom.kalshi).toFixed(1));
        const edge12 = Number((p12 - nom.kalshi).toFixed(1));
        rows.push({
          catId: cat.id,
          catShort: cat.shortName,
          nomId: nom.id,
          nomName: nom.name,
          p10,
          p11,
          p12,
          kalshi: nom.kalshi,
          edge10,
          edge11,
          edge12,
          narrowed: Math.abs(edge12) < Math.abs(edge11),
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
        brier10: c10?.brierVsKalshi ?? 0,
        brier11: c11?.brierVsKalshi ?? 0,
        brier12: c12?.brierVsKalshi ?? 0,
        improvedVs11: (c12?.brierVsKalshi ?? 1) < (c11?.brierVsKalshi ?? 1),
      };
    });
  }, [sweepV10, sweepV11, sweepV12]);

  const mae10 = sweepV10?.calibration?.overall?.maeVsKalshi;
  const mae11 = sweepV11?.calibration?.overall?.maeVsKalshi;
  const mae12 = sweepV12?.calibration?.overall?.maeVsKalshi;
  const brier10 = sweepV10?.calibration?.overall?.brierVsKalshi;
  const brier11 = sweepV11?.calibration?.overall?.brierVsKalshi;
  const brier12 = sweepV12?.calibration?.overall?.brierVsKalshi;

  return (
    <aside className="flex h-full w-full flex-col justify-between border-l border-[#F2EDE4]/10 bg-[#101218] px-5 py-4 overflow-hidden">
      {/* HEADER */}
      <div className="shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D4AF37]">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#E56B6F]" />
            84th Golden Globes · Election Desk (200/200 Reporting)
          </span>

          <div className="flex items-center gap-1.5">
            {/* Compact Scorecard Mode Switcher: Live Results | v1.0 → v1.2 Diff */}
            <div className="flex rounded-md border border-[#F2EDE4]/12 bg-[#141720] p-0.5">
              <button
                id="tab-live-odds"
                type="button"
                onClick={() => setPanelTab('odds')}
                className={`rounded px-2 py-0.5 font-mono-tabular text-[10px] font-semibold transition cursor-pointer ${
                  panelTab === 'odds'
                    ? 'bg-[#D4AF37] text-[#0B0C0F]'
                    : 'text-[#939AA8] hover:text-[#F2EDE4]'
                }`}
              >
                Live Results
              </button>
              <button
                id="tab-v10-v12-diff"
                type="button"
                onClick={() => setPanelTab('diff')}
                className={`flex items-center gap-1 rounded px-2 py-0.5 font-mono-tabular text-[10px] font-semibold transition cursor-pointer ${
                  panelTab === 'diff'
                    ? 'bg-[#D4AF37] text-[#0B0C0F]'
                    : 'text-[#939AA8] hover:text-[#F2EDE4]'
                }`}
              >
                <GitCompareArrows className="h-3 w-3" />
                v1.0 → v1.2 Diff
              </button>
            </div>

            <span className="hidden 2xl:flex items-center gap-1 rounded border border-[#F2EDE4]/10 bg-[#171A23] px-2 py-0.5 font-mono-tabular text-[10px] text-[#A8AEBC]">
              <ShieldCheck className="h-3 w-3 text-[#3EC996]" />
              Jan 2 Lock
            </span>
          </div>
        </div>

        <div className="mt-1 flex items-center justify-between gap-2">
          <h1 className="font-editorial text-[21px] font-bold leading-tight tracking-tight text-[#F2EDE4]">
            {panelTab === 'odds'
              ? category.name
              : 'v1.0 → v1.1 → v1.2 (N=100) vs. Kalshi'}
          </h1>
          {panelTab === 'odds' && (() => {
            const topP = activeWinProbs[sortedNominees[0]?.id] ?? 0;
            const call =
              topP >= 85
                ? { text: 'SOLID', cls: 'border-[#3EC996]/50 bg-[#3EC996]/15 text-[#6EE7B7]' }
                : topP >= 60
                ? { text: 'LIKELY', cls: 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F8E7B2]' }
                : { text: 'TOSS-UP', cls: 'border-[#E56B6F]/50 bg-[#E56B6F]/15 text-[#FCA5A5]' };
            return (
              <span
                className={`shrink-0 rounded border px-1.5 py-0.5 font-mono-tabular text-[9.5px] font-bold ${call.cls}`}
              >
                {call.text}
              </span>
            );
          })()}
        </div>

        {panelTab === 'odds' && sortedNominees.length >= 2 && (() => {
          const p1 = activeWinProbs[sortedNominees[0].id] ?? 0;
          const p2 = activeWinProbs[sortedNominees[1].id] ?? 0;
          const rest = Math.max(0, 100 - p1 - p2);
          const margin = Number((p1 - p2).toFixed(1));
          return (
            <div className="mt-2">
              <div className="mb-1 flex items-center justify-between font-mono-tabular text-[10px]">
                <span className="truncate font-semibold text-[#F8E7B2]">
                  {sortedNominees[0].name} {p1.toFixed(1)}% (+{margin.toFixed(1)} pts)
                </span>
                <span className="truncate font-semibold text-[#5CA8D6]">
                  {sortedNominees[1].name} {p2.toFixed(1)}%
                </span>
              </div>
              <div className="relative h-2.5 w-full overflow-hidden rounded-xs bg-[#1A1E29]">
                <div className="flex h-full w-full">
                  <div className="h-full bg-[#D4AF37]" style={{ width: `${Math.min(100, p1)}%` }} />
                  <div className="h-full bg-[#5CA8D6]" style={{ width: `${Math.min(100 - p1, p2)}%` }} />
                  {rest > 0 && <div className="h-full bg-[#4B5263]" style={{ width: `${rest}%` }} />}
                </div>
                <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-[#F2EDE4]/90" />
              </div>
            </div>
          );
        })()}

        {panelTab === 'odds' && (
          <div
            className="mt-2.5 grid grid-cols-4 gap-1.5"
            role="tablist"
            aria-label="Core Golden Globes film categories"
          >
            {GLOBES_DATA.categories.map((cat) => {
              const active = cat.id === categoryId;
              return (
                <button
                  key={cat.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className={`rounded-md border px-2 py-1.5 text-left text-[11px] font-semibold transition cursor-pointer ${
                    active
                      ? 'border-[#D4AF37]/60 bg-[#D4AF37]/16 text-[#F8E7B2]'
                      : 'border-[#F2EDE4]/8 bg-[#151821] text-[#A6ACB9] hover:border-[#F2EDE4]/20 hover:text-[#F2EDE4]'
                  }`}
                >
                  <div className="truncate">{cat.shortName}</div>
                </button>
              );
            })}
            <div className="flex flex-col justify-center rounded-md border border-[#F2EDE4]/6 bg-[#13161E] px-2 py-1">
              <span className="font-mono-tabular text-[9px] uppercase text-[#7D8494]">
                Kalshi Vol
              </span>
              <span className="font-mono-tabular text-[11px] font-semibold text-[#C8C3B8]">
                {category.kalshiVolume}
              </span>
            </div>
          </div>
        )}
      </div>

      {panelTab === 'odds' ? (
        <>
          {/* #1 CONTRARIAN EDGE CALLOUT */}
          <div className="mt-2.5 shrink-0 rounded-lg border border-[#D4AF37]/25 bg-[#161513] px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Flame className="h-3.5 w-3.5 text-[#D4AF37] shrink-0" />
                <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D4AF37] truncate">
                  #1 Contrarian Edge · {category.shortName}
                </span>
              </div>
              <span
                className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono-tabular text-[11px] font-bold shrink-0 ${
                  isPositiveEdge
                    ? 'bg-[#3EC996]/15 text-[#3EC996]'
                    : 'bg-[#E56B6F]/15 text-[#E56B6F]'
                }`}
              >
                {isPositiveEdge ? (
                  <ArrowUpRight className="h-3 w-3" />
                ) : (
                  <ArrowDownRight className="h-3 w-3" />
                )}
                {isPositiveEdge ? '+' : ''}
                {contrarianEdge.deltaVsKalshi.toFixed(1)}pp vs Kalshi
              </span>
            </div>

            <div className="mt-1 flex items-baseline justify-between gap-2">
              <div className="text-sm font-bold text-[#F2EDE4] truncate">
                {contrarianEdge.nomineeName}
                {contrarianEdge.film !== contrarianEdge.nomineeName && (
                  <span className="ml-1.5 text-xs font-normal text-[#939AA8]">
                    ({contrarianEdge.film})
                  </span>
                )}
              </div>
              <div className="font-mono-tabular text-[11px] text-[#C8C3B8] shrink-0">
                Swarm <strong className="text-[#F2D57E]">{contrarianEdge.swarmPct.toFixed(1)}%</strong>
                {' · '}Kalshi <strong>{contrarianEdge.kalshiPct}%</strong>
                {contrarianEdge.polymarketPct !== null && (
                  <>
                    {' · '}Poly <strong>{contrarianEdge.polymarketPct}%</strong>
                  </>
                )}
              </div>
            </div>
            {edgeNom && (
              <p className="mt-1 truncate text-[11px] text-[#9E998E]" title={edgeNom.winPath}>
                {edgeNom.winPath}
              </p>
            )}
          </div>

          {/* LIVE PROBABILITY COMPARISON BARS */}
          <div className="mt-2.5 flex-1 min-h-0 flex flex-col">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-wider text-[#8C93A3]">
              <span className="flex items-center gap-1.5 truncate">
                {newsShock !== 'NONE' ? (
                  <>
                    <Zap className="h-3 w-3 text-[#F2D57E] shrink-0" />
                    <span className="text-[#F2D57E] truncate">
                      Shock: {activeShockMeta?.shortLabel}
                    </span>
                  </>
                ) : (
                  <>
                    <Scale className="h-3 w-3 text-[#D4AF37] shrink-0" />
                    {scenarioId === 'baseline-consensus' && sweepV12
                      ? `N=${sweepV12.runs} v1.2 Sweep vs. Markets`
                      : 'v1.2 Scenario Win % vs. Markets'}
                  </>
                )}
              </span>
              <div className="grid grid-cols-4 gap-2 text-right w-[196px] shrink-0">
                <span className="text-[#F2D57E]">Swarm</span>
                <span>Kalshi</span>
                <span>Poly</span>
                <span>Edge</span>
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-between gap-1.5 overflow-y-auto pr-0.5">
              {sortedNominees.map((nom, idx) => {
                const swarmPct = activeWinProbs[nom.id] ?? 0;
                const liveVotePct = roundShares[nom.id] ?? 0;
                const edge = Number((swarmPct - nom.kalshi).toFixed(1));
                const isTop = idx === 0;
                const isEdgeRow = nom.id === contrarianEdge.nomineeId;

                return (
                  <div
                    key={nom.id}
                    className={`rounded-lg border px-3 py-2 transition ${
                      isTop
                        ? 'border-[#D4AF37]/30 bg-[#171922]'
                        : 'border-[#F2EDE4]/7 bg-[#13161E]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-[#F2EDE4]">
                            {nom.name}
                          </span>
                          {nom.isNonEnglish && (
                            <span className="rounded bg-[#5CA8D6]/14 px-1 py-0.2 font-mono-tabular text-[9px] text-[#7CC0E8]">
                              INT&apos;L
                            </span>
                          )}
                          {isEdgeRow && (
                            <span className="rounded bg-[#D4AF37]/16 px-1 py-0.2 font-mono-tabular text-[9px] font-semibold text-[#F2D57E]">
                              EDGE
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[10px] text-[#8E95A5]">
                          {nom.film !== nom.name ? `${nom.film} · ` : ''}
                          {nom.distributor} · {nom.totalNoms}{' '}
                          {nom.totalNoms === 1 ? 'nod' : 'nods'} · R{currentRound.roundNumber} ballot{' '}
                          {liveVotePct.toFixed(0)}%
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-2 text-right font-mono-tabular text-[11px] w-[196px] shrink-0">
                        <span className="font-bold text-[#F2D57E]">
                          {swarmPct.toFixed(0)}%
                        </span>
                        <span className="text-[#D2CEC5]">{nom.kalshi}%</span>
                        <span className="text-[#8E95A5]">
                          {nom.polymarket !== null ? `${nom.polymarket}%` : '—'}
                        </span>
                        <span
                          className={`font-semibold ${
                            edge >= 4
                              ? 'text-[#3EC996]'
                              : edge <= -4
                              ? 'text-[#E56B6F]'
                              : 'text-[#8E95A5]'
                          }`}
                        >
                          {edge >= 0 ? '+' : ''}
                          {edge.toFixed(0)}
                        </span>
                      </div>
                    </div>

                    <div className="relative mt-1.5 h-2 w-full rounded-full bg-[#0A0B0F] overflow-visible">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, Math.max(1.5, swarmPct))}%`,
                          background: isTop
                            ? 'linear-gradient(90deg, #B89128 0%, #F2D57E 100%)'
                            : 'linear-gradient(90deg, #5C6578 0%, #99A2B5 100%)',
                        }}
                      />
                      <div
                        className="absolute top-[-2px] bottom-[-2px] w-[2px] bg-[#F2EDE4] shadow"
                        style={{ left: `${Math.min(99, Math.max(0.5, nom.kalshi))}%` }}
                        title={`Kalshi: ${nom.kalshi}%`}
                      />
                      {nom.polymarket !== null && (
                        <div
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2 w-2 rounded-full border border-[#0B0C0F] bg-[#5CA8D6]"
                          style={{ left: `${Math.min(99, Math.max(1, nom.polymarket))}%` }}
                          title={`Polymarket: ${nom.polymarket}%`}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#7D8494]">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="inline-block h-1.5 w-3 rounded-full bg-[#D4AF37]" />
                  Swarm Win %
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-[2px] bg-[#F2EDE4]" />
                  Kalshi
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2 w-2 rounded-full bg-[#5CA8D6]" />
                  Polymarket
                </span>
              </div>
              <span className="truncate max-w-[390px]" title={category.polymarketNote}>
                {category.polymarketNote}
              </span>
            </div>
          </div>
        </>
      ) : (
        /* 3-STAGE CALIBRATION PROGRESSION: v1.0 (N=20) -> v1.1 (N=20) -> v1.2 (N=100) vs. Kalshi */
        <div className="mt-2.5 flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
          {/* Overall Calibration Scorecard Summary */}
          <div className="grid grid-cols-2 gap-2 shrink-0">
            <div className="rounded-lg border border-[#F2EDE4]/10 bg-[#141720] px-3 py-2">
              <div className="font-mono-tabular text-[9px] uppercase tracking-wider text-[#8E95A5]">
                Overall MAE vs. Kalshi (42 noms)
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5 font-mono-tabular text-[11px]">
                <span className="text-[#7D8494]">{mae10?.toFixed(2) ?? '—'}</span>
                <span className="text-[#5C6578]">→</span>
                <span className="text-[#A8AEBC]">{mae11?.toFixed(2) ?? '—'}</span>
                <span className="text-[#5C6578]">→</span>
                <span className="text-sm font-bold text-[#3EC996]">
                  {mae12?.toFixed(2) ?? '—'}pp
                </span>
              </div>
            </div>
            <div className="rounded-lg border border-[#F2EDE4]/10 bg-[#141720] px-3 py-2">
              <div className="font-mono-tabular text-[9px] uppercase tracking-wider text-[#8E95A5]">
                Brier Distance (v1.0 → v1.1 → v1.2)
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5 font-mono-tabular text-[11px]">
                <span className="text-[#7D8494]">{brier10?.toFixed(4) ?? '—'}</span>
                <span className="text-[#5C6578]">→</span>
                <span className="text-[#A8AEBC]">{brier11?.toFixed(4) ?? '—'}</span>
                <span className="text-[#5C6578]">→</span>
                <span className="text-sm font-bold text-[#F2D57E]">
                  {brier12?.toFixed(4) ?? '—'}
                </span>
              </div>
            </div>
          </div>

          {/* v1.2 Calibration Polish Pill Strip + Sub-View Toggle */}
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 text-[10px] text-[#A8AEBC] truncate">
              <span className="rounded border border-[#D4AF37]/25 bg-[#161513] px-1.5 py-0.5 font-mono-tabular text-[9px] text-[#F2D57E]">
                ±0.35 formatAxis + tanh
              </span>
              <span className="rounded border border-[#D4AF37]/25 bg-[#161513] px-1.5 py-0.5 font-mono-tabular text-[9px] text-[#F2D57E]">
                -0.45 Branch Snub
              </span>
              <span className="hidden xl:inline rounded border border-[#D4AF37]/25 bg-[#161513] px-1.5 py-0.5 font-mono-tabular text-[9px] text-[#F2D57E]">
                0-Mean Queer Cov
              </span>
            </div>

            <div className="flex rounded border border-[#F2EDE4]/12 bg-[#141720] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setDiffSubView('contenders')}
                className={`rounded px-1.5 py-0.5 font-mono-tabular text-[9px] font-semibold cursor-pointer ${
                  diffSubView === 'contenders'
                    ? 'bg-[#D4AF37]/25 text-[#F8E7B2]'
                    : 'text-[#8E95A5] hover:text-[#F2EDE4]'
                }`}
              >
                Contenders
              </button>
              <button
                type="button"
                onClick={() => setDiffSubView('categories')}
                className={`rounded px-1.5 py-0.5 font-mono-tabular text-[9px] font-semibold cursor-pointer ${
                  diffSubView === 'categories'
                    ? 'bg-[#D4AF37]/25 text-[#F8E7B2]'
                    : 'text-[#8E95A5] hover:text-[#F2EDE4]'
                }`}
              >
                Per-Category MAE/Brier
              </button>
            </div>
          </div>

          {diffSubView === 'contenders' ? (
            /* 3-Stage Contender Table: v1.0 (N=20) -> v1.1 (N=20) -> v1.2 (N=100) vs Kalshi */
            <div className="flex-1 min-h-0 flex flex-col rounded-lg border border-[#F2EDE4]/10 bg-[#13161E] overflow-hidden">
              <div className="grid grid-cols-12 gap-1 border-b border-[#F2EDE4]/10 bg-[#171A23] px-3 py-1.5 font-mono-tabular text-[9px] uppercase tracking-wider text-[#939AA8]">
                <span className="col-span-4">Race · Contender</span>
                <span className="col-span-2 text-right">v1.0</span>
                <span className="col-span-2 text-right">v1.1</span>
                <span className="col-span-2 text-right text-[#F2D57E]">v1.2</span>
                <span className="col-span-2 text-right">Kalshi</span>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-[#F2EDE4]/6">
                {diffRows.map((row) => {
                  const isSelectedCat = row.catId === categoryId;
                  return (
                    <button
                      key={`${row.catId}-${row.nomId}`}
                      type="button"
                      onClick={() => onSelectCategory(row.catId)}
                      className={`grid w-full grid-cols-12 items-center gap-1 px-3 py-1.5 text-left text-[11px] transition hover:bg-[#1B1F2A] cursor-pointer ${
                        isSelectedCat ? 'bg-[#D4AF37]/8' : ''
                      }`}
                    >
                      <div className="col-span-4 min-w-0">
                        <div className="truncate font-semibold text-[#F2EDE4]">
                          {row.nomName}
                        </div>
                        <div className="truncate text-[9px] text-[#7D8494]">
                          {row.catShort}
                        </div>
                      </div>
                      <span className="col-span-2 text-right font-mono-tabular text-[#7D8494]">
                        {row.p10.toFixed(0)}%
                      </span>
                      <span className="col-span-2 text-right font-mono-tabular text-[#A8AEBC]">
                        {row.p11.toFixed(0)}%
                      </span>
                      <span
                        className={`col-span-2 text-right font-mono-tabular font-bold ${
                          row.narrowed ? 'text-[#3EC996]' : 'text-[#F2D57E]'
                        }`}
                      >
                        {row.p12.toFixed(0)}%
                      </span>
                      <span className="col-span-2 text-right font-mono-tabular text-[#C8C3B8]">
                        {row.kalshi}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Per-Category MAE & Brier Progression Table */
            <div className="flex-1 min-h-0 flex flex-col rounded-lg border border-[#F2EDE4]/10 bg-[#13161E] overflow-hidden">
              <div className="grid grid-cols-12 gap-1 border-b border-[#F2EDE4]/10 bg-[#171A23] px-3 py-1.5 font-mono-tabular text-[9px] uppercase tracking-wider text-[#939AA8]">
                <span className="col-span-4">Category</span>
                <span className="col-span-4 text-right">MAE (1.0→1.1→1.2)</span>
                <span className="col-span-4 text-right text-[#F2D57E]">Brier (1.0→1.1→1.2)</span>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-[#F2EDE4]/6">
                {categoryCalibrationRows.map((row) => (
                  <button
                    key={row.catId}
                    type="button"
                    onClick={() => onSelectCategory(row.catId)}
                    className={`grid w-full grid-cols-12 items-center gap-1 px-3 py-2 text-left text-[11px] transition hover:bg-[#1B1F2A] cursor-pointer ${
                      row.catId === categoryId ? 'bg-[#D4AF37]/8' : ''
                    }`}
                  >
                    <span className="col-span-4 truncate font-semibold text-[#F2EDE4]">
                      {row.catShort}
                    </span>
                    <span className="col-span-4 text-right font-mono-tabular text-[10px] text-[#A8AEBC]">
                      {row.mae10.toFixed(1)}→{row.mae11.toFixed(1)}→
                      <strong className={row.improvedVs11 ? 'text-[#3EC996]' : 'text-[#F2D57E]'}>
                        {row.mae12.toFixed(1)}pp
                      </strong>
                    </span>
                    <span className="col-span-4 text-right font-mono-tabular text-[10px] text-[#A8AEBC]">
                      {row.brier10.toFixed(4)}→{row.brier11.toFixed(4)}→
                      <strong className={row.improvedVs11 ? 'text-[#3EC996]' : 'text-[#F2D57E]'}>
                        {row.brier12.toFixed(4)}
                      </strong>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4 SCENARIO STRESS-TEST TOGGLES */}
      <div className="mt-2.5 shrink-0 border-t border-[#F2EDE4]/10 pt-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.14em] text-[#939AA8]">
            <Sliders className="h-3 w-3 text-[#D4AF37]" />
            Scenario Stress Tests
          </span>
          <span className="font-mono-tabular text-[10px] text-[#7D8494]">
            Consol {(scenario.params.strategicConsolidationRate * 100).toFixed(0)}% · Precursor{' '}
            {scenario.params.precursorWeight.toFixed(2)}× · FYC {scenario.params.fycBoost.toFixed(2)}×
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {GLOBES_DATA.scenarios.map((sc) => {
            const active = sc.id === scenarioId;
            return (
              <button
                key={sc.id}
                type="button"
                disabled={isLiveLoading}
                onClick={() => onSelectScenario(sc.id)}
                className={`rounded-md border px-2.5 py-1.5 text-left transition cursor-pointer disabled:opacity-60 ${
                  active
                    ? 'border-[#D4AF37]/65 bg-[#D4AF37]/15 text-[#F8E7B2]'
                    : 'border-[#F2EDE4]/10 bg-[#151821] text-[#A8AEBC] hover:border-[#F2EDE4]/22 hover:text-[#F2EDE4]'
                }`}
              >
                <div className="text-[11px] font-semibold leading-tight">{sc.label}</div>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
