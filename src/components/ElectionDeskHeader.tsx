import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Info,
  KeyRound,
  Pause,
  Play,
  RefreshCw,
  X,
  Zap,
} from 'lucide-react';
import { GLOBES_DATA } from '../data/globes2027';
import { SEASON_LEDGER, type SeasonViewId } from '../data/seasonLedger';
import { NEWS_SHOCK_OPTIONS } from '../sim/engine';
import type { CategoryId, NewsShockId, ReplaySeed, ScenarioId } from '../sim/types';
import { GoldenGlobesMasthead } from './GoldenGlobesMasthead';
import { InfoTooltip } from './InfoTooltip';
import { LiveApiKeyPopover } from './LiveApiKeyPopover';
import { RoundsExplainerPopover } from './RoundsExplainerPopover';

const EVENT_SWITCHER_TABS: Array<{
  id: SeasonViewId;
  label: string;
  locked?: boolean;
  tooltip: string;
}> = [
  {
    id: 'golden-globes-2027',
    label: 'Globes',
    locked: true,
    tooltip: '84th Golden Globes — cryptographically locked pre-ceremony forecast (SHA-256), open to explore',
  },
  {
    id: 'oscar-noms-2027',
    label: 'Oscar Noms',
    locked: false,
    tooltip: '99th Oscar Nominations (Jan 21) — verified pre-sweep dossier, open to explore',
  },
  {
    id: 'grammys-2027',
    label: 'Grammys',
    locked: true,
    tooltip: '69th Grammy Awards — cryptographically locked pre-ceremony forecast (SHA-256), open to explore',
  },
  {
    id: 'season-scoreboard',
    label: 'Scoreboard',
    locked: false,
    tooltip: '2027 Awards Season Scoreboard & SHA-256 Lock Receipts',
  },
];

const TAB_META: Record<CategoryId, { label: string; fullTitle: string }> = {
  'picture-drama': { label: 'Picture – Drama', fullTitle: 'Best Motion Picture – Drama' },
  'picture-comedy': {
    label: 'Picture – M/C',
    fullTitle: 'Best Motion Picture – Musical or Comedy',
  },
  director: { label: 'Director', fullTitle: 'Best Director – Motion Picture' },
  'actor-drama': { label: 'Actor – Drama', fullTitle: 'Best Actor – Motion Picture Drama' },
  'actress-drama': { label: 'Actress – Drama', fullTitle: 'Best Actress – Motion Picture Drama' },
  'actor-comedy': {
    label: 'Actor – M/C',
    fullTitle: 'Best Actor – Motion Picture Musical or Comedy',
  },
  'actress-comedy': {
    label: 'Actress – M/C',
    fullTitle: 'Best Actress – Motion Picture Musical or Comedy',
  },
};

const SCENARIO_PILL_LABELS: Record<ScenarioId, string> = {
  'baseline-consensus': 'Baseline',
  'heavy-precursor-momentum': 'Critics Surge',
  'international-bloc-split': "Int'l Split",
  'star-power-fyc-surge': 'FYC Star Blitz',
};

const SCENARIO_PLAIN_DESC: Record<ScenarioId, string> = {
  'baseline-consensus':
    'Baseline: Neutral pre-lock electorate weights with balanced critics, international press, and studio visibility.',
  'heavy-precursor-momentum':
    'Critics Surge: Boosts the weight of early critics awards (NYFCC, LAFCA, NBR) across regional desks.',
  'international-bloc-split':
    "Int'l Split: Amplifies divergence between European/Latin/Asian blocs and US/UK press.",
  'star-power-fyc-surge':
    'FYC Star Blitz: Tests heavy studio "For Your Consideration" campaigns, star power, and red-carpet buzz swaying undecided blocs.',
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
  const [eventNavOverflows, setEventNavOverflows] = useState(false);
  const [catNavOverflows, setCatNavOverflows] = useState(false);
  const shockMenuRef = useRef<HTMLDivElement | null>(null);
  const eventNavRef = useRef<HTMLElement | null>(null);
  const catNavRef = useRef<HTMLElement | null>(null);

  const isGlobesView = activeView === 'golden-globes-2027';
  const currentRound = replay.rounds[roundIndex] ?? replay.rounds[0];
  const activeShock = NEWS_SHOCK_OPTIONS.find((opt) => opt.id === newsShock);
  const costText =
    mode === 'live'
      ? `$${(replay.tokenUsage?.estimatedCostUsd ?? 0).toFixed(4)}`
      : '$0.0000';
  const voterCount = replay.voterCount || 200;
  const trialCount =
    replay.winProbTrials ??
    (newsShock !== 'NONE'
      ? 140
      : scenarioId === 'baseline-consensus' && mode === 'replay'
      ? 100
      : 200);
  const compactModel = replay.model.replace(/^gemini-/, '');

  const nonGlobesHudMeta = (() => {
    if (activeView === 'grammys-2027') {
      const entry = SEASON_LEDGER.events['grammys-2027'];
      return {
        voters: '200 Voters',
        phase: `${entry?.marketCount ?? 8} Markets · SHA-256 Locked`,
        tooltip:
          '69th Grammy Awards: 200 AI Academy voters across N=100 Monte Carlo runs, cryptographically sealed ahead of Deloitte ballot cutoff.',
      };
    }
    if (activeView === 'oscar-noms-2027') {
      const entry = SEASON_LEDGER.events['oscar-noms-2027'];
      return {
        voters: '200 Voters',
        phase: `${entry?.marketCount ?? 6} Slates · Dossier Ready`,
        tooltip:
          '99th Oscar Nominations: 200 AI Academy voters configured by branch; pre-sweep dossier verified ahead of Jan 21 lock.',
      };
    }
    return {
      voters: '200 Voters',
      phase: `${SEASON_LEDGER.cumulative.lockedMarketsCount} Locked · ${SEASON_LEDGER.cumulative.lockedEventsCount} Sealed`,
      tooltip:
        '2027 Awards Season Scoreboard: tracks all cryptographically locked pre-ceremony markets across the 2027 awards calendar.',
    };
  })();

  useEffect(() => {
    const checkOverflow = () => {
      if (eventNavRef.current) {
        setEventNavOverflows(
          eventNavRef.current.scrollWidth > eventNavRef.current.clientWidth + 2
        );
      }
      if (catNavRef.current) {
        setCatNavOverflows(
          catNavRef.current.scrollWidth > catNavRef.current.clientWidth + 2
        );
      }
    };
    checkOverflow();
    const ro = new ResizeObserver(checkOverflow);
    if (eventNavRef.current) ro.observe(eventNavRef.current);
    if (catNavRef.current) ro.observe(catNavRef.current);
    window.addEventListener('resize', checkOverflow);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', checkOverflow);
    };
  }, [activeView]);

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
    <header className="sticky top-0 z-50 shrink-0 bg-[#120F0C]/95 backdrop-blur-md border-b border-[rgba(212,175,55,0.16)]">
      {/* ROW 1: Dynamic Masthead + Compact M3E Event Switcher | REPLAY $0/LIVE API + Playback + Runtime HUD */}
      <div className="mx-auto flex h-12 w-full max-w-[1800px] items-center justify-between gap-1.5 min-[1400px]:gap-2 px-6">
        {/* Left: Dynamic Masthead + Event Switcher Pill */}
        <div className="flex items-center gap-1.5 min-[1400px]:gap-2 min-w-0">
          <GoldenGlobesMasthead
            activeView={activeView}
            onClick={() => onSelectView('golden-globes-2027')}
          />

          <div className="flex items-center gap-0.5 min-[1400px]:gap-1 min-w-0">
            <nav
              ref={eventNavRef}
              aria-label="2027 Awards Season Event Switcher"
              className={`flex h-8 items-center gap-0.5 rounded-full border border-[rgba(212,175,55,0.22)] bg-[#191511] p-1 overflow-x-auto scrollbar-none ${
                eventNavOverflows
                  ? '[mask-image:linear-gradient(to_right,black_88%,transparent)]'
                  : ''
              }`}
            >
              {EVENT_SWITCHER_TABS.map((tab) => {
                const active = activeView === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`event-switch-${tab.id}`}
                    type="button"
                    onClick={() => onSelectView(tab.id)}
                    title={tab.tooltip}
                    className={`m3e-morph-pill inline-flex h-6 shrink-0 items-center gap-1 px-2 min-[1400px]:px-2.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                      active
                        ? tab.id === 'season-scoreboard'
                          ? 'rounded-xl bg-[#3A2B14] text-[#FFF2C2] border border-[#E5B94E]/55 shadow-[0_0_10px_rgba(229,185,78,0.18)]'
                          : 'rounded-xl bg-gradient-to-b from-[#F0CA6C] to-[#D4A236] font-bold text-[#1A140B] shadow-[0_2px_8px_rgba(229,185,78,0.24)]'
                        : 'rounded-full border border-transparent text-[#B8AA98] hover:bg-[#2C241D] hover:text-[#F5EFE6]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.locked && (
                      <Check
                        className={`h-3 w-3 shrink-0 ${
                          active ? 'text-[#1A140B]' : 'text-[#E5B94E]'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <InfoTooltip
              title="SHA-256 Sealed Forecasts"
              content="Cryptographically locked pre-ceremony forecast (SHA-256) — open to explore. The checkmark marks events whose baseline probabilities were frozen before official ballot cutoff."
              ariaLabel="What does the checkmark on locked events mean?"
              side="bottom"
              align="left"
              className="shrink-0 p-0.5 min-[1400px]:p-1"
            />
          </div>
        </div>

        {/* Right: REPLAY $0 | LIVE API + Globes Playback Controls + Mandatory Live HUD Pill */}
        <div className="flex items-center gap-1.5 min-[1400px]:gap-2 shrink-0">
          {/* Tactile Segmented REPLAY $0 | LIVE API Toggle Pill + InfoTooltip + BYOK Popover */}
          <div className="relative flex items-center gap-0.5 min-[1400px]:gap-1">
            <div
              className="flex h-8 items-center rounded-full border border-[rgba(212,175,55,0.22)] bg-[#191511] p-1"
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
                title="Instant pre-computed Gemini simulation — $0.0000 API cost"
                className={`m3e-morph-pill flex h-6 items-center rounded-full px-2 min-[1400px]:px-2.5 font-mono-tabular text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                  mode === 'replay'
                    ? 'bg-[#2C241D] text-[#FFF2C2] border border-[rgba(229,185,78,0.40)] shadow-[0_0_10px_rgba(229,185,78,0.12)]'
                    : 'border border-transparent text-[#9E8F7D] hover:text-[#F5EFE6]'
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
                title="Generate a fresh live run using your optional Gemini API key (~$0.01–$0.02/run)"
                className={`m3e-morph-pill flex h-6 items-center gap-1 min-[1400px]:gap-1.5 rounded-full px-2 min-[1400px]:px-2.5 font-mono-tabular text-[11px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                  mode === 'live'
                    ? 'bg-[#3A2B14] text-[#FFF2C2] border border-[#E5B94E]/60 shadow-[0_0_12px_rgba(229,185,78,0.20)]'
                    : isByokOpen
                    ? 'bg-[#241E18] text-[#F5DF9F] border border-[rgba(229,185,78,0.34)]'
                    : 'border border-transparent text-[#9E8F7D] hover:text-[#F5EFE6]'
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

            <InfoTooltip
              title="Replay $0 vs. Live API"
              content={
                <div className="space-y-1.5">
                  <p>
                    <strong className="text-[#F6D87A]">REPLAY $0:</strong> Instant pre-computed
                    Gemini simulation at $0.0000 API cost.
                  </p>
                  <p>
                    <strong className="text-[#34D399]">LIVE API:</strong> Runs a fresh live swarm
                    using your optional Gemini API key (~$0.01–$0.02/run).
                  </p>
                </div>
              }
              ariaLabel="Compare Replay $0 and Live API modes"
              side="bottom"
              align="right"
              className="p-0.5 min-[1400px]:p-1"
            />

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

          {/* Compact Playback Play/Pause & Speed Controls (Scoped to Golden Globes Interactive Desk) */}
          {isGlobesView && (
            <div className="flex h-8 items-center gap-0.5 min-[1400px]:gap-1 rounded-full border border-[rgba(212,175,55,0.20)] bg-[#191511] p-1">
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
                title={isPlaying ? 'Pause R1→R4 auto-playback' : 'Auto-cycle Rounds R1→R4'}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2C241D] text-[#F5EFE6] hover:bg-[#3A2F25] hover:text-[#FFF2C2] transition cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="h-3 w-3" />
                ) : (
                  <Play className="h-3 w-3 translate-x-[0.5px]" />
                )}
              </button>
              <button
                type="button"
                onClick={onCycleSpeed}
                aria-label={`Playback speed ${playbackSpeed}x`}
                title="Cycle playback speed: 0.5x / 1x / 2x"
                className="flex h-6 items-center rounded-full px-1 min-[1400px]:px-1.5 font-mono-tabular text-[11px] font-semibold text-[#C8B9A3] hover:text-[#FFF2C2] transition cursor-pointer"
              >
                {playbackSpeed}x
              </button>
              {mode === 'live' && (
                <>
                  <button
                    type="button"
                    onClick={onTriggerLiveRerun}
                    disabled={isLiveLoading}
                    aria-label="Re-run fresh live Gemini simulation"
                    title="Re-run fresh live Gemini simulation"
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
          )}

          {/* Mandatory Live HUD Pill (Voters · Trials/Status · Round · Model · Cost) */}
          <div className="relative">
            <div className="flex h-8 items-center gap-1 min-[1400px]:gap-1.5 rounded-full border border-[#E5B94E]/45 bg-gradient-to-b from-[#261E14] to-[#1A140D] px-2 min-[1400px]:px-3 font-mono-tabular text-[11px] font-semibold text-[#F5DF9F] shadow-[0_0_16px_rgba(229,185,78,0.10)]">
              {/* Tiny Gold Laurel Crest */}
              <svg
                viewBox="0 0 16 14"
                className="h-3.5 w-3.5 shrink-0 text-[#E5B94E]"
                aria-hidden="true"
              >
                <path
                  d="M5 12C2.3 10.2 1.8 6.4 3.4 3.2M11 12c2.7-1.8 3.2-5.6 1.6-8.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <circle cx="8" cy="6.5" r="2.2" fill="currentColor" />
              </svg>

              {isGlobesView ? (
                <>
                  <InfoTooltip
                    title="Voters & Monte Carlo Runs"
                    content={`${voterCount} AI journalists vote per simulated election; N=${trialCount} is the number of independent Monte Carlo election runs averaged to compute final win odds (100 Baseline lock · 140 News Shock · 200+ Scenario preset).`}
                    ariaLabel={`Explain ${voterCount} Voters and N=${trialCount} Monte Carlo trials`}
                    side="bottom"
                    align="right"
                    className="font-mono-tabular text-[11px] font-semibold text-[#F5DF9F] hover:text-[#FFF2C2]"
                  >
                    <span className="border-b border-dotted border-[#E5B94E]/45 whitespace-nowrap">
                      <span className="hidden min-[1400px]:inline">{voterCount} Voters</span>
                      <span className="min-[1400px]:hidden">{voterCount}v</span> · N={trialCount}
                    </span>
                  </InfoTooltip>
                  <span className="text-[#E5B94E]/70" aria-hidden="true">
                    ·
                  </span>
                  <button
                    id="hud-rounds-trigger"
                    type="button"
                    onClick={() => setRoundsHelpOpen((open) => !open)}
                    aria-expanded={roundsHelpOpen}
                    aria-haspopup="dialog"
                    title="What are R1–R4? Click to view the 4 voting milestones."
                    className="inline-flex items-center gap-0.5 min-[1400px]:gap-1 rounded-md px-0.5 min-[1400px]:px-1 -mx-0.5 min-[1400px]:-mx-1 text-[#F5DF9F] underline decoration-[#E5B94E]/45 decoration-dotted underline-offset-2 hover:bg-[#3A2B14]/70 hover:text-[#FFF2C2] transition cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      R{currentRound.roundNumber}/{replay.rounds.length}
                    </span>
                    <Info className="h-3 w-3 text-[#E5B94E]" />
                  </button>
                </>
              ) : (
                <InfoTooltip
                  title="Active Event Status"
                  content={nonGlobesHudMeta.tooltip}
                  ariaLabel="Explain active event simulation metadata"
                  side="bottom"
                  align="right"
                  className="font-mono-tabular text-[11px] font-semibold text-[#F5DF9F] hover:text-[#FFF2C2]"
                >
                  <span className="border-b border-dotted border-[#E5B94E]/45 whitespace-nowrap">
                    <span className="hidden min-[1400px]:inline">{nonGlobesHudMeta.voters}</span>
                    <span className="min-[1400px]:hidden">200v</span> · {nonGlobesHudMeta.phase}
                  </span>
                </InfoTooltip>
              )}

              <span className="text-[#E5B94E]/70" aria-hidden="true">
                ·
              </span>
              <span
                className="text-[#C8B9A3] whitespace-nowrap"
                title={`Active Gemini model: ${replay.model}`}
              >
                <span className="hidden min-[1400px]:inline">{replay.model}</span>
                <span className="min-[1400px]:hidden">{compactModel}</span>
              </span>
              <span className="text-[#E5B94E]/70" aria-hidden="true">
                ·
              </span>
              <span className="font-bold text-[#F6D87A] whitespace-nowrap">{costText}</span>
            </div>

            {isGlobesView && (
              <RoundsExplainerPopover
                isOpen={roundsHelpOpen}
                onClose={() => setRoundsHelpOpen(false)}
                currentRoundIndex={roundIndex}
                rounds={replay.rounds}
                onSelectRound={onRoundChange}
                variant="desktop-right"
                triggerSelector="#hud-rounds-trigger"
              />
            )}
          </div>
        </div>
      </div>

      {/* ROW 2: M3E Connected Category Tabs + Unified Scenarios + News Shock Control */}
      {isGlobesView && (
        <div className="mx-auto flex h-11 w-full max-w-[1800px] items-center justify-between gap-1.5 min-[1400px]:gap-2 px-6 pb-1">
          {/* Left: 7 Film Category Tabs + M/C Explainer */}
          <div className="flex items-center gap-1 min-[1400px]:gap-1.5 min-w-0">
            <nav
              ref={catNavRef}
              className={`flex h-8 items-center gap-0.5 min-[1400px]:gap-1 rounded-full border border-[rgba(212,175,55,0.20)] bg-[#191511] p-1 overflow-x-auto scrollbar-none ${
                catNavOverflows
                  ? '[mask-image:linear-gradient(to_right,black_90%,transparent)]'
                  : ''
              }`}
              role="tablist"
              aria-label="Core Golden Globes film categories"
            >
              {GLOBES_DATA.categories.map((cat) => {
                const active = cat.id === categoryId;
                const meta = TAB_META[cat.id];
                return (
                  <button
                    key={cat.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    title={meta.fullTitle}
                    onClick={() => onSelectCategory(cat.id)}
                    className={`m3e-morph-pill flex h-6 shrink-0 items-center px-2 min-[1400px]:px-3 text-[11px] min-[1400px]:text-[12px] cursor-pointer whitespace-nowrap ${
                      active
                        ? 'rounded-xl bg-gradient-to-b from-[#F0CA6C] to-[#D4A236] font-bold text-[#1A140B] shadow-[0_2px_10px_rgba(229,185,78,0.28)]'
                        : 'rounded-full bg-[#241E18]/55 font-medium text-[#B8AA98] hover:bg-[#2C241D] hover:text-[#F5EFE6]'
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </nav>

            <InfoTooltip
              title="M/C = Musical or Comedy"
              content="The Golden Globes splits Best Picture, Lead Actor, and Lead Actress into Drama vs. Musical or Comedy (M/C)."
              ariaLabel="What does M/C mean?"
              side="bottom"
              align="left"
              className="shrink-0 p-0.5 min-[1400px]:p-1"
            />
          </div>

          {/* Right: 4 Unified Scenario Presets + Honest Velvet-Burgundy News Shock Control */}
          <div className="flex items-center gap-1.5 min-[1400px]:gap-2 shrink-0">
            {/* 4 Scenario Toggle Pills + Plain-English Tooltip */}
            <div className="flex items-center gap-0.5 min-[1400px]:gap-1">
              <div
                className="flex h-8 items-center gap-0.5 rounded-full border border-[rgba(212,175,55,0.20)] bg-[#191511] p-1"
                role="group"
                aria-label="What-if scenario presets"
              >
                {GLOBES_DATA.scenarios.map((sc) => {
                  const active = sc.id === scenarioId;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => onSelectScenario(sc.id)}
                      title={SCENARIO_PLAIN_DESC[sc.id]}
                      className={`m3e-morph-pill flex h-6 items-center px-1.5 min-[1400px]:px-2.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                        active
                          ? 'rounded-xl bg-[#2C241D] text-[#FFF2C2] border border-[rgba(229,185,78,0.36)] shadow-xs'
                          : 'rounded-full border border-transparent text-[#9E8F7D] hover:text-[#F5EFE6]'
                      }`}
                    >
                      {SCENARIO_PILL_LABELS[sc.id]}
                    </button>
                  );
                })}
              </div>

              <InfoTooltip
                title="What-If Scenarios"
                maxWidth={320}
                content={
                  <ul className="space-y-1.5">
                    {GLOBES_DATA.scenarios.map((sc) => (
                      <li key={sc.id} className="leading-snug">
                        <span className="font-semibold text-[#F6D87A]">
                          {SCENARIO_PILL_LABELS[sc.id]}:
                        </span>{' '}
                        {SCENARIO_PLAIN_DESC[sc.id].replace(/^[^:]+:\s*/, '')}
                      </li>
                    ))}
                  </ul>
                }
                ariaLabel="Explain what-if scenario presets"
                side="bottom"
                align="right"
                className="p-0.5 min-[1400px]:p-1"
              />
            </div>

            {/* Velvet-Burgundy News Shock Control (Unified when NONE, Real Split Clear/Choose when Active) */}
            <div ref={shockMenuRef} className="relative flex items-center gap-0.5 min-[1400px]:gap-1">
              <div
                className={`flex h-8 items-center rounded-2xl border p-0 overflow-hidden transition shadow-[0_4px_14px_rgba(74,18,28,0.45)] ${
                  newsShock !== 'NONE'
                    ? 'border-[#E5B94E]/75 bg-gradient-to-b from-[#7F1D2E] to-[#4A121C] shadow-[0_0_16px_rgba(229,185,78,0.22)]'
                    : 'border-[#9E2E42]/70 bg-gradient-to-b from-[#6B1827] to-[#4A121C] hover:border-[#C23E56]'
                }`}
              >
                {newsShock === 'NONE' ? (
                  <button
                    id="news-shock-trigger"
                    type="button"
                    aria-expanded={shockMenuOpen}
                    aria-haspopup="listbox"
                    onClick={() => setShockMenuOpen((o) => !o)}
                    className="flex h-8 items-center gap-1 min-[1400px]:gap-1.5 px-2.5 min-[1400px]:px-3 text-[11px] min-[1400px]:text-[12px] font-semibold text-[#FCEBD2] hover:bg-white/6 transition cursor-pointer whitespace-nowrap"
                  >
                    <Zap className="h-3.5 w-3.5 text-[#E5B94E] fill-[#E5B94E]/30 shrink-0" />
                    <span className="hidden min-[1400px]:inline">Inject News Shock</span>
                    <span className="min-[1400px]:hidden">News Shock</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-[#F2D3C8] transition-transform duration-200 ${
                        shockMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                ) : (
                  <>
                    <button
                      id="news-shock-trigger"
                      type="button"
                      onClick={() => {
                        onNewsShockChange('NONE');
                        setShockMenuOpen(false);
                      }}
                      title="Clear active hypothetical shock and return to Baseline Lock"
                      aria-label={`Clear active shock ${activeShock?.shortLabel ?? newsShock} and return to Baseline Lock`}
                      className="flex h-8 items-center gap-1 min-[1400px]:gap-1.5 pl-2.5 pr-2 min-[1400px]:pl-3 min-[1400px]:pr-2.5 text-[11px] min-[1400px]:text-[12px] font-semibold text-[#FCEBD2] hover:bg-white/8 transition cursor-pointer whitespace-nowrap"
                    >
                      <Zap className="h-3.5 w-3.5 text-[#E5B94E] fill-[#E5B94E]/30 shrink-0" />
                      <span>Shock: {activeShock?.shortLabel ?? newsShock}</span>
                      <X className="h-3 w-3 text-[#F2D3C8] shrink-0" aria-hidden="true" />
                    </button>
                    <div className="h-4 w-[1px] bg-[#F5EFE6]/22" aria-hidden="true" />
                    <button
                      id="news-shock-chevron"
                      type="button"
                      aria-label="Choose a different News Shock event"
                      aria-expanded={shockMenuOpen}
                      aria-haspopup="listbox"
                      onClick={() => setShockMenuOpen((o) => !o)}
                      className="flex h-8 items-center justify-center px-2 text-[#F2D3C8] hover:bg-white/8 transition cursor-pointer"
                    >
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform duration-200 ${
                          shockMenuOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </>
                )}
              </div>

              <InfoTooltip
                title="Hypothetical News Shocks"
                content="Counterfactual breaking-news stress tests injected right before Round 3 (Dec 28) to measure how volatile each race is. These are simulated what-if scenarios — not real events."
                ariaLabel="Explain hypothetical News Shock controls"
                side="bottom"
                align="right"
                className="p-0.5 min-[1400px]:p-1"
              />

              {shockMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Hypothetical News Shock options"
                  className="m3e-shock-pulse absolute right-0 top-[40px] z-50 w-[360px] rounded-2xl border border-[rgba(229,185,78,0.36)] bg-[#241E18]/98 p-2 shadow-[0_18px_42px_rgba(0,0,0,0.78)] backdrop-blur-xl"
                >
                  <div className="px-2.5 pt-1 pb-2 border-b border-[rgba(212,175,55,0.14)]">
                    <div className="font-eyebrow text-[11px] font-semibold text-[#F5DF9F]">
                      Hypothetical What-If Shocks (Injected before R3)
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#B8AA98]">
                      Simulated stress tests, not real events · re-runs Monte Carlo win odds.
                    </p>
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {NEWS_SHOCK_OPTIONS.map((opt) => {
                      const selected = opt.id === newsShock;
                      const displayLabel =
                        opt.id === 'NONE' ? 'No Shock (Baseline Lock)' : opt.label;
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
                          className={`flex w-full items-start justify-between gap-2 rounded-xl px-3 py-2 text-left transition cursor-pointer ${
                            selected
                              ? 'bg-[#4A121C] border border-[#E5B94E]/50 text-[#FFF2C2]'
                              : 'border border-transparent text-[#F5EFE6] hover:bg-[#2C241D]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-start gap-1.5 text-[12px] font-semibold leading-snug">
                              {opt.id !== 'NONE' && (
                                <Zap className="mt-0.5 h-3 w-3 text-[#E5B94E] shrink-0" />
                              )}
                              <span className="line-clamp-2">{displayLabel}</span>
                            </div>
                            {opt.headline && (
                              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#B8AA98]">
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
