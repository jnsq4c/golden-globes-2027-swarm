import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Info, KeyRound, Pause, Play, RefreshCw, Zap } from 'lucide-react';
import { GLOBES_DATA } from '../data/globes2027';
import { NEWS_SHOCK_OPTIONS } from '../sim/engine';
import type { CategoryId, NewsShockId, ReplaySeed, ScenarioId } from '../sim/types';
import { GoldenGlobesMasthead } from './GoldenGlobesMasthead';
import { LiveApiKeyPopover } from './LiveApiKeyPopover';
import { RoundsExplainerPopover } from './RoundsExplainerPopover';
import type { SeasonViewId } from '../data/seasonLedger';

const EVENT_SWITCHER_TABS: Array<{ id: SeasonViewId; label: string; shortLabel: string }> = [
  { id: 'golden-globes-2027', label: 'Golden Globes (Locked)', shortLabel: 'Globes (Locked)' },
  { id: 'oscar-noms-2027', label: 'Oscar Noms (Jan 21)', shortLabel: 'Oscar Noms' },
  { id: 'grammys-2027', label: 'Grammys (Locked)', shortLabel: 'Grammys (Locked)' },
  { id: 'season-scoreboard', label: '2027 Scoreboard', shortLabel: 'Scoreboard' },
];

const TAB_LABELS: Record<CategoryId, string> = {
  'picture-drama': 'Picture – Drama',
  'picture-comedy': 'Picture – M/C',
  director: 'Director',
  'actor-drama': 'Actor – Drama',
  'actress-drama': 'Actress – Drama',
  'actor-comedy': 'Actor – M/C',
  'actress-comedy': 'Actress – M/C',
};

const SCENARIO_PILL_LABELS: Record<ScenarioId, string> = {
  'baseline-consensus': 'Baseline',
  'heavy-precursor-momentum': 'Heavy Precursor',
  'international-bloc-split': 'International Split',
  'star-power-fyc-surge': 'Star-Power FYC',
};

interface ElectionDeskHeaderProps {
  activeView: SeasonViewId;
  onSelectView: (view: SeasonViewId) => void;
  replay: ReplaySeed;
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
  onToggleMode: () => void;
  onTriggerLiveRerun: () => void;
  byokKey: string;
  serverLiveReady: boolean;
  isByokOpen: boolean;
  byokNotice: string | null;
  onOpenByok: () => void;
  onCloseByok: () => void;
  onSubmitByokKey: (apiKey: string) => void;
  onClearByokKey: () => void;
  newsShock: NewsShockId;
  onNewsShockChange: (shock: NewsShockId) => void;
}

export const ElectionDeskHeader: React.FC<ElectionDeskHeaderProps> = ({
  activeView,
  onSelectView,
  replay,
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
  onToggleMode,
  onTriggerLiveRerun,
  byokKey,
  serverLiveReady,
  isByokOpen,
  byokNotice,
  onOpenByok,
  onCloseByok,
  onSubmitByokKey,
  onClearByokKey,
  newsShock,
  onNewsShockChange,
}) => {
  const [shockMenuOpen, setShockMenuOpen] = useState(false);
  const [roundsHelpOpen, setRoundsHelpOpen] = useState(false);
  const shockMenuRef = useRef<HTMLDivElement | null>(null);

  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];
  const activeShock = NEWS_SHOCK_OPTIONS.find((opt) => opt.id === newsShock);
  const costText =
    mode === 'live'
      ? `$${(replay.tokenUsage?.estimatedCostUsd ?? 0).toFixed(4)}`
      : '$0.00';
  const voterCount = replay.voterCount || 200;
  const trialCount =
    newsShock !== 'NONE'
      ? 140
      : scenarioId === 'baseline-consensus' && mode === 'replay'
      ? 100
      : 200;

  useEffect(() => {
    if (!shockMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (shockMenuRef.current && !shockMenuRef.current.contains(e.target as Node)) {
        setShockMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShockMenuOpen(false);
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [shockMenuOpen]);

  return (
    <header className="sticky top-0 z-50 shrink-0 bg-[#120F0C]/95 backdrop-blur-md border-b border-[rgba(212,175,55,0.14)]">
      {/* ROW 1: Chiseled Masthead + Spring M3E Event Switcher | REPLAY $0/LIVE API + Playback + Runtime Pill */}
      <div className="flex h-[50px] items-center justify-between gap-3 px-5">
        {/* Left: GoldenGlobesMasthead + Compact M3E Event Switcher Pill */}
        <div className="flex items-center gap-3 min-w-0">
          <GoldenGlobesMasthead />

          <nav
            aria-label="2027 Awards Season Event Switcher"
            className="flex items-center gap-0.5 rounded-full border border-[rgba(212,175,55,0.22)] bg-[#191511] p-0.5 overflow-x-auto scrollbar-none"
          >
            {EVENT_SWITCHER_TABS.map((tab) => {
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`event-switch-${tab.id}`}
                  type="button"
                  onClick={() => onSelectView(tab.id)}
                  className={`m3e-morph-pill shrink-0 px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    active
                      ? tab.id === 'season-scoreboard'
                        ? 'rounded-xl bg-[#3A2B14] text-[#FFF2C2] border border-[#E5B94E]/55 shadow-[0_0_10px_rgba(229,185,78,0.18)]'
                        : 'rounded-xl bg-gradient-to-b from-[#F0CA6C] to-[#D4A236] font-bold text-[#1A140B] shadow-[0_2px_8px_rgba(229,185,78,0.24)]'
                      : 'rounded-full border border-transparent text-[#B8AA98] hover:bg-[#2C241D] hover:text-[#F5EFE6]'
                  }`}
                >
                  <span className="hidden 2xl:inline">{tab.label}</span>
                  <span className="2xl:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: REPLAY $0 | LIVE API + Compact Playback Controls + Gold-Trimmed Runtime Pill */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Tactile Segmented REPLAY $0 | LIVE API Toggle Pill + Optional BYOK Popover */}
          <div className="relative">
            <div
              className="flex items-center rounded-full border border-[rgba(212,175,55,0.20)] bg-[#191511] p-0.5"
              role="group"
              aria-label="Simulation data source mode"
            >
              <button
                id="mode-toggle-replay"
                type="button"
                onClick={() => {
                  if (mode !== 'replay') onToggleMode();
                  else if (isByokOpen) onCloseByok();
                }}
                className={`m3e-morph-pill rounded-full px-3 py-1 font-mono-tabular text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                  mode === 'replay'
                    ? 'bg-[#2C241D] text-[#FFF2C2] border border-[rgba(229,185,78,0.38)] shadow-[0_0_10px_rgba(229,185,78,0.12)]'
                    : 'border border-transparent text-[#9B8E7E] hover:text-[#F5EFE6]'
                }`}
              >
                REPLAY $0
              </button>
              <button
                id="mode-toggle-live"
                type="button"
                onClick={() => {
                  if (mode !== 'live') onToggleMode();
                }}
                disabled={isLiveLoading}
                aria-expanded={isByokOpen}
                aria-haspopup="dialog"
                className={`m3e-morph-pill flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-tabular text-[11px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                  mode === 'live'
                    ? 'bg-[#3A2B14] text-[#FFF2C2] border border-[#E5B94E]/60 shadow-[0_0_12px_rgba(229,185,78,0.20)]'
                    : isByokOpen
                    ? 'bg-[#241E18] text-[#F5DF9F] border border-[rgba(229,185,78,0.32)]'
                    : 'border border-transparent text-[#9B8E7E] hover:text-[#F5EFE6]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    mode === 'live'
                      ? 'bg-[#10B981] shadow-[0_0_6px_#10B981]'
                      : 'bg-[#E5B94E]'
                  }`}
                />
                {isLiveLoading ? 'LIVE…' : 'LIVE API'}
              </button>
            </div>

            <LiveApiKeyPopover
              isOpen={isByokOpen}
              onClose={onCloseByok}
              currentKey={byokKey}
              isLoading={isLiveLoading}
              inlineNotice={byokNotice}
              onSubmitKey={onSubmitByokKey}
              onClearKey={onClearByokKey}
              variant="desktop"
            />
          </div>

          {/* Compact Playback Play/Pause & Speed Controls */}
          <div className="flex items-center gap-1 rounded-full border border-[rgba(212,175,55,0.18)] bg-[#191511] p-0.5">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2C241D] text-[#F5EFE6] hover:bg-[#3A2F25] hover:text-[#FFF2C2] transition cursor-pointer"
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 translate-x-[0.5px]" />}
            </button>
            <button
              type="button"
              onClick={onCycleSpeed}
              aria-label={`Playback speed ${playbackSpeed}x`}
              className="rounded-full px-2 py-0.5 font-mono-tabular text-[10.5px] font-semibold text-[#C8B9A3] hover:text-[#FFF2C2] transition cursor-pointer"
            >
              {playbackSpeed}x
            </button>
            {mode === 'live' && (
              <>
                <button
                  type="button"
                  onClick={onTriggerLiveRerun}
                  disabled={isLiveLoading}
                  aria-label="Run fresh live Gemini seed"
                  title="Run fresh live Gemini seed"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[#C8B9A3] hover:bg-[#2C241D] hover:text-[#FFF2C2] transition cursor-pointer disabled:opacity-40"
                >
                  <RefreshCw className={`h-3 w-3 ${isLiveLoading ? 'animate-spin' : ''}`} />
                </button>
                {!serverLiveReady && byokKey && (
                  <button
                    type="button"
                    onClick={onOpenByok}
                    disabled={isLiveLoading}
                    aria-label="Manage session Gemini API key"
                    title="Manage session Gemini API key"
                    className="flex h-6 w-6 items-center justify-center rounded-full text-[#E5B94E] hover:bg-[#2C241D] hover:text-[#FFF2C2] transition cursor-pointer disabled:opacity-40"
                  >
                    <KeyRound className="h-3 w-3" />
                  </button>
                )}
              </>
            )}
          </div>

          {/* Gold-Trimmed Tonal Runtime HUD Pill (Model · Voters · Trials · Round · Cost) */}
          <div className="relative">
            <div
              className="flex items-center gap-1.5 rounded-full border border-[#E5B94E]/45 bg-gradient-to-b from-[#261E14] to-[#1A140D] px-3.5 py-1 font-mono-tabular text-[11px] font-semibold text-[#F5DF9F] shadow-[0_0_16px_rgba(229,185,78,0.10)]"
              title={`Model: ${replay.model} · Voters: ${voterCount} · Monte Carlo Trials: N=${trialCount} · Round ${currentRound.roundNumber}: ${currentRound.phaseName} (${currentRound.dateLabel}) · Estimated API Cost: ${mode === 'live' ? costText : '$0.0000'}`}
            >
              {/* Tiny Gold Laurel Crest */}
              <svg viewBox="0 0 16 14" className="h-3.5 w-3.5 shrink-0 text-[#E5B94E]" aria-hidden="true">
                <path
                  d="M5 12C2.3 10.2 1.8 6.4 3.4 3.2M11 12c2.7-1.8 3.2-5.6 1.6-8.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <circle cx="8" cy="6.5" r="2.2" fill="currentColor" />
              </svg>
              <span>{voterCount} Voters</span>
              <span className="text-[#E5B94E]/70" aria-hidden="true">·</span>
              <span>N={trialCount}</span>
              <span className="text-[#E5B94E]/70" aria-hidden="true">·</span>
              <button
                id="hud-rounds-trigger"
                type="button"
                onClick={() => setRoundsHelpOpen((open) => !open)}
                aria-expanded={roundsHelpOpen}
                aria-haspopup="dialog"
                title="What are R1–R4? Click to view the 4 voting milestones."
                className="inline-flex items-center gap-1 rounded-md px-1 -mx-1 text-[#F5DF9F] underline decoration-[#E5B94E]/45 decoration-dotted underline-offset-2 hover:bg-[#3A2B14]/70 hover:text-[#FFF2C2] transition cursor-pointer"
              >
                <span>R{currentRound.roundNumber}/{replay.rounds.length}</span>
                <Info className="h-2.5 w-2.5 text-[#E5B94E]" />
              </button>
              <span className="hidden xl:inline text-[#E5B94E]/70" aria-hidden="true">·</span>
              <span className="hidden xl:inline text-[#C8B9A3]">{replay.model}</span>
              <span className="text-[#E5B94E]/70" aria-hidden="true">·</span>
              <span className="font-bold text-[#F6D87A]">{costText}</span>
            </div>

            <RoundsExplainerPopover
              isOpen={roundsHelpOpen}
              onClose={() => setRoundsHelpOpen(false)}
              currentRoundIndex={roundIndex}
              rounds={replay.rounds}
              onSelectRound={onRoundChange}
              variant="desktop-right"
              triggerSelector="#hud-rounds-trigger"
            />
          </div>
        </div>
      </div>

      {/* ROW 2: M3E Connected Category Button Group (7 Film Categories) + Scenarios + Velvet Burgundy Split Button */}
      {activeView === 'golden-globes-2027' && (
      <div className="flex h-[46px] items-center justify-between gap-3 px-5 pb-2">
        {/* Left: Material 3 Expressive Connected Button Group */}
        <nav
          className="flex items-center gap-1 rounded-full border border-[rgba(212,175,55,0.18)] bg-[#191511] p-1 overflow-x-auto scrollbar-none"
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
                className={`m3e-morph-pill shrink-0 px-3 py-1 text-[12px] cursor-pointer whitespace-nowrap ${
                  active
                    ? 'rounded-2xl bg-gradient-to-b from-[#F0CA6C] to-[#D4A236] font-bold text-[#1A140B] shadow-[0_2px_10px_rgba(229,185,78,0.28)]'
                    : 'rounded-full bg-[#241E18]/55 font-medium text-[#B8AA98] hover:bg-[#2C241D] hover:text-[#F5EFE6]'
                }`}
              >
                {TAB_LABELS[cat.id]}
              </button>
            );
          })}
        </nav>

        {/* Right: 4 Scenario Toggles + Rich Velvet-Burgundy Expressive Split Button */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* 4 Scenario Toggle Pills */}
          <div
            className="flex items-center gap-0.5 rounded-full border border-[rgba(212,175,55,0.18)] bg-[#191511] p-1"
            role="group"
            aria-label="Scenario presets"
          >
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
                      ? 'rounded-xl bg-[#2C241D] text-[#FFF2C2] border border-[rgba(229,185,78,0.34)] shadow-xs'
                      : 'rounded-full border border-transparent text-[#9E8F7D] hover:text-[#F5EFE6]'
                  }`}
                >
                  {SCENARIO_PILL_LABELS[sc.id]}
                </button>
              );
            })}
          </div>

          {/* Velvet-Burgundy Material 3 Expressive Split Button (⚡ Inject News Shock ▾) */}
          <div ref={shockMenuRef} className="relative">
            <div
              className={`flex items-center rounded-2xl border p-0 overflow-hidden transition shadow-[0_4px_14px_rgba(74,18,28,0.45)] ${
                newsShock !== 'NONE'
                  ? 'border-[#E5B94E]/75 bg-gradient-to-b from-[#7F1D2E] to-[#4A121C] shadow-[0_0_16px_rgba(229,185,78,0.22)]'
                  : 'border-[#9E2E42]/70 bg-gradient-to-b from-[#6B1827] to-[#4A121C] hover:border-[#C23E56]'
              }`}
            >
              <button
                id="news-shock-trigger"
                type="button"
                onClick={() => setShockMenuOpen((o) => !o)}
                className="flex h-[34px] items-center gap-1.5 pl-3.5 pr-2.5 text-[12px] font-semibold text-[#FCEBD2] hover:bg-white/6 transition cursor-pointer whitespace-nowrap"
              >
                <Zap className="h-3.5 w-3.5 text-[#E5B94E] fill-[#E5B94E]/30 shrink-0" />
                <span>
                  {newsShock === 'NONE'
                    ? 'Inject News Shock'
                    : `Shock: ${activeShock?.shortLabel ?? newsShock}`}
                </span>
              </button>
              <div className="h-5 w-[1px] bg-[#F5EFE6]/18" />
              <button
                id="news-shock-chevron"
                type="button"
                aria-label="Choose News Shock event"
                aria-expanded={shockMenuOpen}
                aria-haspopup="listbox"
                onClick={() => setShockMenuOpen((o) => !o)}
                className="flex h-[34px] items-center justify-center px-2.5 text-[#F2D3C8] hover:bg-white/8 transition cursor-pointer"
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    shockMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {shockMenuOpen && (
              <div
                role="listbox"
                aria-label="Late-breaking News Shock options"
                className="m3e-shock-pulse absolute right-0 top-[42px] z-50 w-[320px] rounded-2xl border border-[rgba(229,185,78,0.34)] bg-[#1B1612]/98 p-1.5 shadow-[0_18px_42px_rgba(0,0,0,0.75)] backdrop-blur-xl"
              >
                <div className="px-2.5 pt-1 pb-1.5 font-eyebrow text-[9.5px] font-semibold text-[#B8AA98]">
                  Dec 26 – Jan 1 Late-Breaking Shocks (Pre-Round 3)
                </div>
                <div className="space-y-0.5">
                  {NEWS_SHOCK_OPTIONS.map((opt) => {
                    const selected = opt.id === newsShock;
                    return (
                      <button
                        key={opt.id}
                        role="option"
                        aria-selected={selected}
                        type="button"
                        onClick={() => {
                          onNewsShockChange(opt.id);
                          setShockMenuOpen(false);
                        }}
                        className={`flex w-full items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                          selected
                            ? 'bg-[#4A121C] border border-[#E5B94E]/45 text-[#FFF2C2]'
                            : 'border border-transparent text-[#F5EFE6] hover:bg-[#2C241D]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[12px] font-semibold">
                            {opt.id !== 'NONE' && (
                              <Zap className="h-3 w-3 text-[#E5B94E] shrink-0" />
                            )}
                            <span className="truncate">{opt.label}</span>
                          </div>
                          {opt.headline && (
                            <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-[#B8AA98]">
                              {opt.headline}
                            </p>
                          )}
                        </div>
                        {selected && (
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5B94E]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      )}
    </header>
  );
};
