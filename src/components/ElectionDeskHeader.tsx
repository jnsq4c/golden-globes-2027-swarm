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
    <header className="shrink-0 bg-[#FBF7F0]/90 backdrop-blur-md border-b border-[#E6DCCD]">
      {/* ROW 1: Brand + Tactile Segmented Mode Toggle + Playback + Runtime Chip */}
      <div className="flex h-12 items-center justify-between gap-4 px-5">
        {/* Left: Gold Laurel + Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#FFE0B2] text-[#C96A00]">
            <Award className="h-4 w-4" />
          </div>
          <span className="font-editorial text-[16px] font-extrabold tracking-[-0.02em] text-[#C96A00] whitespace-nowrap">
            84th GOLDEN GLOBES
          </span>
          <span className="text-[#CBBDA9] font-bold">·</span>
          <span className="font-editorial text-[15px] font-bold tracking-[0.02em] text-[#1F1168] whitespace-nowrap">
            SWARM FORECAST
          </span>
          <span className="rounded-full bg-[#FFE0B2] px-2 py-0.5 font-mono-tabular text-[10.5px] font-bold text-[#4A2400]">
            2027
          </span>
        </div>

        {/* Right: REPLAY $0 | LIVE API + Playback + Runtime Tonal Chip */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Tactile Segmented REPLAY $0 | LIVE API Toggle */}
          <div className="flex items-center rounded-full bg-[#EFE4D4] p-0.5 border border-[#DFD2BE]">
            <button
              type="button"
              onClick={() => {
                if (mode !== 'replay') onToggleMode();
              }}
              className={`m3e-morph-pill rounded-full px-3 py-1 font-mono-tabular text-[10.5px] font-bold cursor-pointer ${
                mode === 'replay'
                  ? 'bg-[#3B28A8] text-white shadow-xs'
                  : 'text-[#61584D] hover:text-[#1E1B16]'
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
              className={`m3e-morph-pill flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-tabular text-[10.5px] font-bold cursor-pointer ${
                mode === 'live'
                  ? 'bg-[#3B28A8] text-white shadow-xs'
                  : 'text-[#61584D] hover:text-[#1E1B16]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  mode === 'live' ? 'bg-[#34D399]' : 'bg-[#C96A00]'
                }`}
              />
              {isLiveLoading ? 'LIVE…' : 'LIVE API'}
            </button>
          </div>

          {/* Playback Play/Pause & Speed Tonal Controls */}
          <div className="flex items-center gap-1 rounded-full bg-[#EFE4D4] p-0.5 border border-[#DFD2BE]">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#1E1B16] shadow-2xs hover:bg-[#FFF5E4] cursor-pointer"
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={onCycleSpeed}
              className="rounded-full px-2 py-0.5 font-mono-tabular text-[10.5px] font-bold text-[#4A4137] hover:text-[#1E1B16] cursor-pointer"
            >
              {playbackSpeed}x
            </button>
            {mode === 'live' && (
              <button
                type="button"
                onClick={onTriggerLiveRerun}
                disabled={isLiveLoading}
                title="Run fresh live Gemini seed"
                className="flex h-6 w-6 items-center justify-center rounded-full text-[#4A4137] hover:bg-white cursor-pointer disabled:opacity-40"
              >
                <RefreshCw className={`h-3 w-3 ${isLiveLoading ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>

          {/* Tonal Runtime HUD Chip */}
          <div className="flex items-center gap-1.5 rounded-full border border-[#E5C99A] bg-[#FFF5E4] px-3 py-1 font-mono-tabular text-[10.5px] font-semibold text-[#4A2400]">
            <span>200 Voters</span>
            <span className="text-[#C96A00]/50">·</span>
            <span>N=100</span>
            <span className="text-[#C96A00]/50">·</span>
            <span>{replay.model}</span>
            <span className="text-[#C96A00]/50">·</span>
            <span>R{currentRound.roundNumber}/4</span>
            <span className="text-[#C96A00]/50">·</span>
            <span className="font-bold text-[#C96A00]">{costText}</span>
          </div>
        </div>
      </div>

      {/* ROW 2: M3 Connected Button Group (7 Categories) + Expressive Gold Split Button + 4 Scenarios */}
      <div className="flex h-12 items-center justify-between gap-3 px-5 pb-1.5">
        {/* M3 Connected Button Group — shape-morphing pills -> rounded-2xl indigo-plum */}
        <nav
          className="flex items-center gap-1.5 overflow-x-auto scrollbar-none"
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
                className={`m3e-morph-pill shrink-0 px-3.5 py-1.5 text-[12px] font-semibold cursor-pointer ${
                  active
                    ? 'rounded-2xl bg-[#3B28A8] text-white shadow-sm'
                    : 'rounded-full bg-[#EFE4D4] text-[#4A4137] hover:bg-[#E7D9C5] hover:text-[#1E1B16]'
                }`}
              >
                {TAB_LABELS[cat.id]}
              </button>
            );
          })}
        </nav>

        {/* Right: Bold Gold Expressive Split Button (Inject News Shock) + 4 Scenario Toggles */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex items-center">
            <Zap className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#4A2400]" />
            <select
              id="news-shock-select"
              aria-label="Inject News Shock"
              value={newsShock}
              onChange={(e) => onNewsShockChange(e.target.value as NewsShockId)}
              className={`h-8 appearance-none rounded-2xl border pr-7 pl-8 text-[12px] font-bold transition cursor-pointer focus:outline-none shadow-xs ${
                newsShock !== 'NONE'
                  ? 'border-[#C96A00] bg-gradient-to-b from-[#FBBF24] to-[#E58E0B] text-[#2B1600]'
                  : 'border-[#EAB308]/70 bg-gradient-to-b from-[#FCD34D] to-[#F59E0B] text-[#3B1D00] hover:brightness-98'
              }`}
            >
              {NEWS_SHOCK_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.id === 'NONE' ? 'Inject News Shock' : `Shock: ${opt.shortLabel}`}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#4A2400]" />
          </div>

          {/* 4 Compact Scenario Tonal Pills */}
          <div className="flex items-center gap-1 rounded-full bg-[#EFE4D4] p-0.5 border border-[#DFD2BE]">
            {GLOBES_DATA.scenarios.map((sc) => {
              const active = sc.id === scenarioId;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScenario(sc.id)}
                  title={sc.description}
                  className={`m3e-morph-pill px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    active
                      ? 'rounded-xl bg-white text-[#1E1B16] shadow-2xs'
                      : 'rounded-full text-[#61584D] hover:text-[#1E1B16]'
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
