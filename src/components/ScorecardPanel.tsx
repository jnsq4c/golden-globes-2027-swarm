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
  categoryId,
  onSelectCategory,
  scenarioId,
  onSelectScenario,
  roundIndex,
  isLiveLoading,
  newsShock,
}) => {
  const [panelTab, setPanelTab] = useState<'odds' | 'diff'>('odds');

  const category = getCategory(categoryId);
  const scenario = getScenario(scenarioId);
  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];
  const activeShockMeta = NEWS_SHOCK_OPTIONS.find((s) => s.id === newsShock);

  // Use N=20 v1.1 Sweep for Baseline + NONE shock; use dynamic scenarioWinProbs for stress tests or injected news shocks
  const activeWinProbs = useMemo(() => {
    if (
      scenarioId === 'baseline-consensus' &&
      newsShock === 'NONE' &&
      sweepV11?.categories?.[categoryId]
    ) {
      return sweepV11.categories[categoryId].winPct;
    }
    return replay.scenarioWinProbs[categoryId];
  }, [scenarioId, newsShock, sweepV11, categoryId, replay]);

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

  // Build A/B Diff rows highlighting the top 2 contenders + biggest movers per category across all 7 races
  const diffRows = useMemo(() => {
    if (!sweepV10 || !sweepV11) return [];
    const rows: Array<{
      catId: CategoryId;
      catShort: string;
      nomId: string;
      nomName: string;
      p10: number;
      p11: number;
      kalshi: number;
      shift: number;
      edge10: number;
      edge11: number;
      narrowed: boolean;
    }> = [];

    for (const cat of GLOBES_DATA.categories) {
      const win10 = sweepV10.categories[cat.id]?.winPct ?? {};
      const win11 = sweepV11.categories[cat.id]?.winPct ?? {};

      // Pick top 2 by max(v10, v11, kalshi)
      const ranked = [...cat.nominees]
        .sort(
          (a, b) =>
            Math.max(win10[b.id] ?? 0, win11[b.id] ?? 0, b.kalshi) -
            Math.max(win10[a.id] ?? 0, win11[a.id] ?? 0, a.kalshi)
        )
        .slice(0, 2);

      for (const nom of ranked) {
        const p10 = win10[nom.id] ?? 0;
        const p11 = win11[nom.id] ?? 0;
        const shift = Number((p11 - p10).toFixed(1));
        const edge10 = Number((p10 - nom.kalshi).toFixed(1));
        const edge11 = Number((p11 - nom.kalshi).toFixed(1));
        rows.push({
          catId: cat.id,
          catShort: cat.shortName,
          nomId: nom.id,
          nomName: nom.name,
          p10,
          p11,
          kalshi: nom.kalshi,
          shift,
          edge10,
          edge11,
          narrowed: Math.abs(edge11) < Math.abs(edge10),
        });
      }
    }
    return rows;
  }, [sweepV10, sweepV11]);

  const mae10 = sweepV10?.calibration?.overall?.maeVsKalshi;
  const mae11 = sweepV11?.calibration?.overall?.maeVsKalshi;
  const brier10 = sweepV10?.calibration?.overall?.brierVsKalshi;
  const brier11 = sweepV11?.calibration?.overall?.brierVsKalshi;

  return (
    <aside className="flex h-full w-full flex-col justify-between border-l border-[#F2EDE4]/10 bg-[#101218] px-5 py-4 overflow-hidden">
      {/* HEADER */}
      <div className="shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D4AF37]">
            84th Golden Globes · v1.1 Discourse Layer
          </span>

          <div className="flex items-center gap-1.5">
            {/* Compact Scorecard Mode Switcher: Live Odds | v1.0 vs v1.1 Diff */}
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
                Live Odds
              </button>
              <button
                id="tab-v10-v11-diff"
                type="button"
                onClick={() => setPanelTab('diff')}
                className={`flex items-center gap-1 rounded px-2 py-0.5 font-mono-tabular text-[10px] font-semibold transition cursor-pointer ${
                  panelTab === 'diff'
                    ? 'bg-[#D4AF37] text-[#0B0C0F]'
                    : 'text-[#939AA8] hover:text-[#F2EDE4]'
                }`}
              >
                <GitCompareArrows className="h-3 w-3" />
                v1.0 vs v1.1 Diff
              </button>
            </div>

            <span className="hidden 2xl:flex items-center gap-1 rounded border border-[#F2EDE4]/10 bg-[#171A23] px-2 py-0.5 font-mono-tabular text-[10px] text-[#A8AEBC]">
              <ShieldCheck className="h-3 w-3 text-[#3EC996]" />
              Jan 2 Lock
            </span>
          </div>
        </div>

        <h1 className="font-editorial mt-0.5 text-[25px] font-bold leading-tight tracking-tight text-[#F2EDE4]">
          {panelTab === 'odds'
            ? 'Voter Swarm vs. Prediction Markets'
            : 'v1.0 Mechanics vs. v1.1 Politics Calibration'}
        </h1>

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
                    {scenarioId === 'baseline-consensus' && sweepV11
                      ? `N=${sweepV11.runs} v1.1 Sweep vs. Markets`
                      : 'v1.1 Scenario Win % vs. Markets'}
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
        /* v1.0 vs v1.1 A/B CALIBRATION DIFF VIEW */
        <div className="mt-2.5 flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
          {/* Calibration Scorecard Summary */}
          <div className="grid grid-cols-2 gap-2 shrink-0">
            <div className="rounded-lg border border-[#F2EDE4]/10 bg-[#141720] px-3 py-2">
              <div className="font-mono-tabular text-[9px] uppercase tracking-wider text-[#8E95A5]">
                Overall MAE vs. Kalshi (42 noms)
              </div>
              <div className="mt-0.5 flex items-baseline gap-2 font-mono-tabular">
                <span className="text-xs text-[#939AA8]">
                  v1.0 {mae10?.toFixed(2) ?? '—'}pp
                </span>
                <span className="text-[#7D8494]">→</span>
                <span className="text-sm font-bold text-[#3EC996]">
                  v1.1 {mae11?.toFixed(2) ?? '—'}pp
                </span>
              </div>
            </div>
            <div className="rounded-lg border border-[#F2EDE4]/10 bg-[#141720] px-3 py-2">
              <div className="font-mono-tabular text-[9px] uppercase tracking-wider text-[#8E95A5]">
                Brier-Style Distance vs. Kalshi
              </div>
              <div className="mt-0.5 flex items-baseline gap-2 font-mono-tabular">
                <span className="text-xs text-[#939AA8]">
                  v1.0 {brier10?.toFixed(4) ?? '—'}
                </span>
                <span className="text-[#7D8494]">→</span>
                <span className="text-sm font-bold text-[#F2D57E]">
                  v1.1 {brier11?.toFixed(4) ?? '—'}
                </span>
              </div>
            </div>
          </div>

          {/* 4 Discourse Layer Drivers Strip */}
          <div className="grid grid-cols-2 gap-1.5 shrink-0 text-[10px]">
            <div className="rounded border border-[#D4AF37]/20 bg-[#161513] px-2.5 py-1.5">
              <span className="font-semibold text-[#F2D57E]">Polarization:</span>{' '}
              <span className="text-[#A8AEBC]">Chile CIA backlash, LBN fatigue, Odyssey floor</span>
            </div>
            <div className="rounded border border-[#D4AF37]/20 bg-[#161513] px-2.5 py-1.5">
              <span className="font-semibold text-[#F2D57E]">Theatrical War:</span>{' '}
              <span className="text-[#A8AEBC]">IMAX savior bonus vs. Netflix Best-Pic drag</span>
            </div>
            <div className="rounded border border-[#D4AF37]/20 bg-[#161513] px-2.5 py-1.5">
              <span className="font-semibold text-[#F2D57E]">Queer Wave:</span>{' '}
              <span className="text-[#A8AEBC]">Shared latent factor (LBN, Scott, Club Kid)</span>
            </div>
            <div className="rounded border border-[#D4AF37]/20 bg-[#161513] px-2.5 py-1.5">
              <span className="font-semibold text-[#F2D57E]">Anti-Stunt:</span>{' '}
              <span className="text-[#A8AEBC]">HFPA-Penske cynicism caps Cruise &amp; Ippolito</span>
            </div>
          </div>

          {/* Side-by-Side v1.0 vs v1.1 vs Kalshi Table */}
          <div className="flex-1 min-h-0 flex flex-col rounded-lg border border-[#F2EDE4]/10 bg-[#13161E] overflow-hidden">
            <div className="grid grid-cols-12 gap-1 border-b border-[#F2EDE4]/10 bg-[#171A23] px-3 py-1.5 font-mono-tabular text-[9px] uppercase tracking-wider text-[#939AA8]">
              <span className="col-span-5">Race · Contender</span>
              <span className="col-span-2 text-right">v1.0</span>
              <span className="col-span-2 text-right text-[#F2D57E]">v1.1</span>
              <span className="col-span-1 text-right">Kal</span>
              <span className="col-span-2 text-right">Shift</span>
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
                    <div className="col-span-5 min-w-0">
                      <div className="truncate font-semibold text-[#F2EDE4]">
                        {row.nomName}
                      </div>
                      <div className="truncate text-[9px] text-[#7D8494]">
                        {row.catShort}
                      </div>
                    </div>
                    <span className="col-span-2 text-right font-mono-tabular text-[#939AA8]">
                      {row.p10.toFixed(0)}%
                    </span>
                    <span className="col-span-2 text-right font-mono-tabular font-bold text-[#F2D57E]">
                      {row.p11.toFixed(0)}%
                    </span>
                    <span className="col-span-1 text-right font-mono-tabular text-[#C8C3B8]">
                      {row.kalshi}%
                    </span>
                    <span
                      className={`col-span-2 text-right font-mono-tabular font-semibold ${
                        row.narrowed
                          ? 'text-[#3EC996]'
                          : Math.abs(row.shift) >= 5
                          ? 'text-[#E56B6F]'
                          : 'text-[#8E95A5]'
                      }`}
                    >
                      {row.shift >= 0 ? '+' : ''}
                      {row.shift.toFixed(0)}pp
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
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
