import React, { useMemo } from 'react';
import { ArrowDownRight, ArrowUpRight, Flame, Scale, ShieldCheck, Sliders } from 'lucide-react';
import { GLOBES_DATA, getCategory, getScenario } from '../data/globes2027';
import { computeContrarianEdge } from '../sim/engine';
import type {
  CategoryId,
  ReplaySeed,
  ScenarioId,
  SweepBenchmark,
} from '../sim/types';

interface ScorecardPanelProps {
  replay: ReplaySeed;
  sweepBenchmark: SweepBenchmark | null;
  categoryId: CategoryId;
  onSelectCategory: (id: CategoryId) => void;
  scenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  roundIndex: number;
  isLiveLoading: boolean;
}

export const ScorecardPanel: React.FC<ScorecardPanelProps> = ({
  replay,
  sweepBenchmark,
  categoryId,
  onSelectCategory,
  scenarioId,
  onSelectScenario,
  roundIndex,
  isLiveLoading,
}) => {
  const category = getCategory(categoryId);
  const scenario = getScenario(scenarioId);
  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];

  // For Baseline Consensus in Replay mode, blend or show N=20 Gemini Sweep win probs alongside scenario win probs
  const activeWinProbs = useMemo(() => {
    if (scenarioId === 'baseline-consensus' && sweepBenchmark?.categories?.[categoryId]) {
      return sweepBenchmark.categories[categoryId].winPct;
    }
    return replay.scenarioWinProbs[categoryId];
  }, [scenarioId, sweepBenchmark, categoryId, replay]);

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

  return (
    <aside className="flex h-full w-full flex-col justify-between border-l border-[#F2EDE4]/10 bg-[#101218] px-5 py-4 overflow-hidden">
      {/* HEADER */}
      <div className="shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D4AF37]">
            84th Golden Globes · Jan 10, 2027
          </span>
          <span className="flex items-center gap-1 rounded border border-[#F2EDE4]/10 bg-[#171A23] px-2 py-0.5 font-mono-tabular text-[10px] text-[#A8AEBC]">
            <ShieldCheck className="h-3 w-3 text-[#3EC996]" />
            KPMG Lock Jan 2
          </span>
        </div>

        <h1 className="font-editorial mt-0.5 text-[26px] font-bold leading-tight tracking-tight text-[#F2EDE4]">
          Voter Swarm vs. Prediction Markets
        </h1>

        {/* 6 Marquee Film Groups / 7 Core Film Ballots Selector */}
        <div
          className="mt-3 grid grid-cols-4 gap-1.5"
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
      </div>

      {/* #1 CONTRARIAN EDGE CALLOUT */}
      <div className="mt-3 shrink-0 rounded-lg border border-[#D4AF37]/25 bg-[#161513] px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D4AF37]">
              #1 Contrarian Edge · {category.shortName}
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono-tabular text-[11px] font-bold ${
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
          <div className="text-sm font-bold text-[#F2EDE4]">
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

      {/* LIVE PROBABILITY COMPARISON BARS (Swarm Win % vs Kalshi % vs Polymarket %) */}
      <div className="mt-3 flex-1 min-h-0 flex flex-col">
        <div className="mb-1.5 flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-wider text-[#8C93A3]">
          <span className="flex items-center gap-1.5">
            <Scale className="h-3 w-3 text-[#D4AF37]" />
            {scenarioId === 'baseline-consensus' && sweepBenchmark
              ? `N=${sweepBenchmark.runs} Sweep Win % vs. Markets`
              : 'Scenario Win % vs. Markets'}
          </span>
          <div className="grid grid-cols-4 gap-2 text-right w-[196px]">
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
                      {nom.distributor} · {nom.totalNoms} {nom.totalNoms === 1 ? 'nod' : 'nods'} · R{currentRound.roundNumber} ballot {liveVotePct.toFixed(0)}%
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

                {/* Layered Probability Bar: Gold = Swarm Win %, White tick = Kalshi %, Cyan dot = Polymarket % */}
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
                  {/* Kalshi vertical marker */}
                  <div
                    className="absolute top-[-2px] bottom-[-2px] w-[2px] bg-[#F2EDE4] shadow"
                    style={{ left: `${Math.min(99, Math.max(0.5, nom.kalshi))}%` }}
                    title={`Kalshi: ${nom.kalshi}%`}
                  />
                  {/* Polymarket dot marker */}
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

        {/* Bar Legend + Polymarket liquidity caveat */}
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

      {/* 4 SCENARIO STRESS-TEST TOGGLES */}
      <div className="mt-3 shrink-0 border-t border-[#F2EDE4]/10 pt-3">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.14em] text-[#939AA8]">
            <Sliders className="h-3 w-3 text-[#D4AF37]" />
            Scenario Stress Tests
          </span>
          <span className="font-mono-tabular text-[10px] text-[#7D8494]">
            Consol {(scenario.params.strategicConsolidationRate * 100).toFixed(0)}% · Precursor {scenario.params.precursorWeight.toFixed(2)}× · FYC {scenario.params.fycBoost.toFixed(2)}×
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
                <div className="text-[11px] font-semibold leading-tight">
                  {sc.label}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
