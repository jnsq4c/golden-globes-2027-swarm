import React from 'react';
import { Award, ChevronDown, Pause, Play, RefreshCw, Zap } from 'lucide-react';
import { GLOBES_DATA } from '../data/globes2027';
import { NEWS_SHOCK_OPTIONS } from '../sim/engine';
import type { CategoryId, NewsShockId, ReplaySeed, ScenarioId } from '../sim/types';

const TAB_LABELS: Record<CategoryId, string> = {
  'picture-drama': 'Picture – Drama',
  'picture-comedy': 'Picture – M/C',
  director: 'Director',
  'actor-drama': 'Actor – Drama',
  'actress-drama': 'Actress – Drama',
  'actor-comedy': 'Actor – M/C',
  'actress-comedy': 'Actress – M/C',
};

interface ElectionDeskHeaderProps {
  replay: ReplaySeed;
  categoryId: CategoryId;
  onSelectCategory: (id: CategoryId) => void;
  scenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  roundIndex: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  playbackSpeed: 0.5 | 1 | 2;
  onCycleSpeed: () => void;
  mode: 'replay' | 'live';
  isLiveLoading: boolean;
  onToggleMode: () => void;
  onTriggerLiveRerun: () => void;
  newsShock: NewsShockId;
  onNewsShockChange: (shock: NewsShockId) => void;
}

export const ElectionDeskHeader: React.FC<ElectionDeskHeaderProps> = ({
  replay,
  categoryId,
  onSelectCategory,
  scenarioId,
  onSelectScenario,
  roundIndex,
  isPlaying,
  onTogglePlay,
  playbackSpeed,
  onCycleSpeed,
  mode,
  isLiveLoading,
  onToggleMode,
  onTriggerLiveRerun,
  newsShock,
  onNewsShockChange,
}) => {
  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];
  const costText =
    mode === 'live'
      ? `$${(replay.tokenUsage?.estimatedCostUsd ?? 0).toFixed(4)}`
      : '$0.0000';

  return (
    <header className="shrink-0 border-b border-[#E2E8F0] bg-white">
      {/* ROW 1: Brand & Runtime HUD */}
      <div className="flex h-12 items-center justify-between gap-4 border-b border-[#F1F5F9] px-5">
        {/* Left Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FEF3C7] text-[#D97706]">
            <Award className="h-4 w-4" />
          </div>
          <span className="text-[15px] font-extrabold tracking-[-0.02em] text-[#0F172A] whitespace-nowrap">
            84th GOLDEN GLOBES
          </span>
          <span className="h-4 w-px bg-[#CBD5E1]" />
          <span className="text-[13.5px] font-semibold tracking-[0.04em] text-[#334155] whitespace-nowrap">
            SWARM FORECAST
          </span>
          <span className="rounded-md bg-[#FEF3C7] px-1.5 py-0.5 font-mono-tabular text-[10.5px] font-bold text-[#B45309]">
            2027
          </span>
        </div>

        {/* Right Runtime HUD + Playback + Mode Segmented Toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Mandatory Live HUD Pill */}
          <div className="flex items-center gap-2 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1 font-mono-tabular text-[11px] font-medium text-[#92400E]">
            <span className="h-2 w-2 rounded-full bg-[#D97706]" />
            <span>200 Voters</span>
            <span className="text-[#D97706]/50">·</span>
            <span>N=100</span>
            <span className="text-[#D97706]/50">·</span>
            <span>{replay.model}</span>
            <span className="text-[#D97706]/50">·</span>
            <span>R{currentRound.roundNumber}/4</span>
            <span className="text-[#D97706]/50">·</span>
            <span className="font-bold text-[#78350F]">{costText}</span>
          </div>

          {/* Playback Controls */}
          <div className="flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#0F172A] shadow-xs hover:bg-[#F1F5F9] cursor-pointer"
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={onCycleSpeed}
              className="rounded-full px-2 py-0.5 font-mono-tabular text-[10.5px] font-semibold text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              {playbackSpeed}x
            </button>
            {mode === 'live' && (
              <button
                type="button"
                onClick={onTriggerLiveRerun}
                disabled={isLiveLoading}
                title="Run fresh live Gemini seed"
                className="flex h-6 w-6 items-center justify-center rounded-full text-[#475569] hover:bg-white hover:text-[#0F172A] cursor-pointer disabled:opacity-40"
              >
                <RefreshCw className={`h-3 w-3 ${isLiveLoading ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>

          {/* REPLAY $0 | LIVE API Segmented Pill */}
          <div className="flex items-center rounded-full border border-[#E2E8F0] bg-[#F1F5F9] p-0.5">
            <button
              type="button"
              onClick={() => {
                if (mode !== 'replay') onToggleMode();
              }}
              className={`rounded-full px-2.5 py-1 font-mono-tabular text-[10.5px] font-bold transition cursor-pointer ${
                mode === 'replay'
                  ? 'bg-[#0F172A] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              REPLAY $0
            </button>
            <button
              type="button"
              onClick={() => {
                if (mode !== 'live') onToggleMode();
              }}
              disabled={isLiveLoading}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-mono-tabular text-[10.5px] font-bold transition cursor-pointer ${
                mode === 'live'
                  ? 'bg-[#0F172A] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  mode === 'live' ? 'bg-[#10B981]' : 'bg-[#94A3B8]'
                }`}
              />
              {isLiveLoading ? 'LIVE…' : 'LIVE API'}
            </button>
          </div>
        </div>
      </div>

      {/* ROW 2: 7 Category Tabs + Inject News Shock + 4 Scenario Toggles */}
      <div className="flex h-11 items-center justify-between gap-3 px-5">
        {/* 7 Horizontal Underline Category Tabs */}
        <nav
          className="flex h-full items-center gap-1 overflow-x-auto scrollbar-none"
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
                className={`relative flex h-full shrink-0 items-center px-2.5 text-[12.5px] transition cursor-pointer ${
                  active
                    ? 'font-bold text-[#0F172A] bg-[#FFFBEB]/70'
                    : 'font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
              >
                <span>{TAB_LABELS[cat.id]}</span>
                {active && (
                  <span className="absolute right-1.5 bottom-0 left-1.5 h-[2.5px] rounded-t-full bg-[#D97706]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Inject News Shock Dropdown + 4 Compact Scenario Toggles */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Inject News Shock Dropdown */}
          <div className="relative flex items-center">
            <Zap
              className={`pointer-events-none absolute left-2.5 h-3.5 w-3.5 ${
                newsShock !== 'NONE' ? 'text-[#D97706]' : 'text-[#F59E0B]'
              }`}
            />
            <select
              id="news-shock-select"
              aria-label="Inject News Shock"
              value={newsShock}
              onChange={(e) => onNewsShockChange(e.target.value as NewsShockId)}
              className={`h-7 appearance-none rounded-lg border pr-7 pl-7 text-[11.5px] font-semibold transition cursor-pointer focus:outline-none ${
                newsShock !== 'NONE'
                  ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#92400E]'
                  : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#CBD5E1]'
              }`}
            >
              {NEWS_SHOCK_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.id === 'NONE' ? 'Inject News Shock' : `Shock: ${opt.shortLabel}`}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[#64748B]" />
          </div>

          <span className="h-4 w-px bg-[#E2E8F0]" />

          {/* 4 Scenario Toggles */}
          <div className="flex items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
            {GLOBES_DATA.scenarios.map((sc) => {
              const active = sc.id === scenarioId;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScenario(sc.id)}
                  title={sc.description}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#0F172A] shadow-xs ring-1 ring-[#E2E8F0]'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {sc.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
};
