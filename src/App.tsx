import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ElectionDeskHeader } from './components/ElectionDeskHeader';
import { MainDeskColumn } from './components/MainDeskColumn';
import { RightIntelColumn } from './components/RightIntelColumn';
import { MobileTradingShell } from './components/MobileTradingShell';
import { PREBAKED_REPLAYS, SWEEP_V1_0, SWEEP_V1_1, SWEEP_V1_2 } from './data/replays';
import { applyNewsShockToReplay, buildHydratedVoters } from './sim/engine';
import type {
  CategoryId,
  NewsShockId,
  ReplaySeed,
  ScenarioId,
  SyntheticVoter,
} from './sim/types';

export default function App() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>('baseline-consensus');
  const [categoryId, setCategoryId] = useState<CategoryId>('picture-drama');
  const [newsShock, setNewsShock] = useState<NewsShockId>('NONE');
  const [roundIndex, setRoundIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<0.5 | 1 | 2>(1);
  const [mode, setMode] = useState<'replay' | 'live'>('replay');
  const [liveReplays, setLiveReplays] = useState<Record<string, ReplaySeed>>({});
  const [isLiveLoading, setIsLiveLoading] = useState<boolean>(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  const liveKey = `${scenarioId}::${newsShock}`;

  const activeReplay: ReplaySeed = useMemo(() => {
    if (mode === 'live' && liveReplays[liveKey]) {
      return liveReplays[liveKey];
    }
    const base = PREBAKED_REPLAYS[scenarioId];
    return applyNewsShockToReplay(base, scenarioId, newsShock, true);
  }, [mode, liveReplays, liveKey, scenarioId, newsShock]);

  const prevVotersRef = useRef<SyntheticVoter[] | undefined>(undefined);

  const voters = useMemo(() => {
    const hydrated = buildHydratedVoters(
      activeReplay,
      roundIndex,
      scenarioId,
      680,
      400,
      prevVotersRef.current,
      newsShock,
      true
    );
    prevVotersRef.current = hydrated;
    return hydrated;
  }, [activeReplay, roundIndex, scenarioId, newsShock]);

  // Auto-advance through the 4 rounds on Frame 1 for immediate living motion
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = Math.round(4200 / playbackSpeed);
    const timer = window.setInterval(() => {
      setRoundIndex((prev) => (prev + 1) % activeReplay.rounds.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, playbackSpeed, activeReplay.rounds.length]);

  const runLiveSimulation = useCallback(
    async (targetScenario: ScenarioId, targetShock: NewsShockId) => {
      setIsLiveLoading(true);
      setLiveError(null);
      try {
        const resp = await fetch('/api/live-sim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scenarioId: targetScenario,
            newsShock: targetShock,
            enableDiscourseLayer: true,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data?.error || `HTTP ${resp.status}`);
        }
        const key = `${targetScenario}::${targetShock}`;
        setLiveReplays((prev) => ({ ...prev, [key]: data as ReplaySeed }));
        setRoundIndex(targetShock !== 'NONE' ? 2 : 0);
        setIsPlaying(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setLiveError(
          `Live API unavailable (${msg}). Start server.mjs with GEMINI_API_KEY configured, or continue in $0.00 Replay mode.`
        );
        setMode('replay');
      } finally {
        setIsLiveLoading(false);
      }
    },
    []
  );

  const handleToggleMode = useCallback(() => {
    if (mode === 'replay') {
      setMode('live');
      if (!liveReplays[liveKey]) {
        void runLiveSimulation(scenarioId, newsShock);
      }
    } else {
      setMode('replay');
      setLiveError(null);
    }
  }, [mode, liveReplays, liveKey, scenarioId, newsShock, runLiveSimulation]);

  const handleSelectScenario = useCallback(
    (nextScenario: ScenarioId) => {
      setScenarioId(nextScenario);
      setRoundIndex(newsShock !== 'NONE' ? 2 : 0);
      setIsPlaying(true);
      const nextKey = `${nextScenario}::${newsShock}`;
      if (mode === 'live' && !liveReplays[nextKey]) {
        void runLiveSimulation(nextScenario, newsShock);
      }
    },
    [mode, liveReplays, newsShock, runLiveSimulation]
  );

  const handleNewsShockChange = useCallback(
    (nextShock: NewsShockId) => {
      setNewsShock(nextShock);
      // Jump straight to Round 3 (Dec 28 Coalition Pivot) when injecting a mid-run shock so motion is immediate
      setRoundIndex(nextShock !== 'NONE' ? 2 : 0);
      setIsPlaying(true);
      const nextKey = `${scenarioId}::${nextShock}`;
      if (mode === 'live' && !liveReplays[nextKey]) {
        void runLiveSimulation(scenarioId, nextShock);
      }
    },
    [mode, liveReplays, scenarioId, runLiveSimulation]
  );

  const handleCycleSpeed = useCallback(() => {
    setPlaybackSpeed((prev) => (prev === 0.5 ? 1 : prev === 1 ? 2 : 0.5));
  }, []);

  return (
    <>
      {/* Mobile (<1024px): Light-Mode Editorial Election Results Shell */}
      <MobileTradingShell
        replay={activeReplay}
        voters={voters}
        sweepV10={SWEEP_V1_0}
        sweepV11={SWEEP_V1_1}
        sweepV12={SWEEP_V1_2}
        categoryId={categoryId}
        onSelectCategory={setCategoryId}
        scenarioId={scenarioId}
        onSelectScenario={handleSelectScenario}
        roundIndex={roundIndex}
        onRoundChange={(idx) => {
          setRoundIndex(idx);
          setIsPlaying(false);
        }}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        playbackSpeed={playbackSpeed}
        onCycleSpeed={handleCycleSpeed}
        mode={mode}
        isLiveLoading={isLiveLoading}
        liveError={liveError}
        onToggleMode={handleToggleMode}
        newsShock={newsShock}
        onNewsShockChange={handleNewsShockChange}
      />

      {/* Desktop (>=1024px): 16:9 Material 3 Expressive Black-Tie Golden Globes Gala Desk */}
      <div className="hidden lg:flex h-screen w-screen flex-col overflow-hidden bg-[#120F0C] text-[#F5EFE6]">
        <ElectionDeskHeader
          replay={activeReplay}
          categoryId={categoryId}
          onSelectCategory={setCategoryId}
          scenarioId={scenarioId}
          onSelectScenario={handleSelectScenario}
          roundIndex={roundIndex}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          playbackSpeed={playbackSpeed}
          onCycleSpeed={handleCycleSpeed}
          mode={mode}
          isLiveLoading={isLiveLoading}
          onToggleMode={handleToggleMode}
          onTriggerLiveRerun={() => void runLiveSimulation(scenarioId, newsShock)}
          newsShock={newsShock}
          onNewsShockChange={handleNewsShockChange}
        />

        {liveError && (
          <div
            role="alert"
            className="shrink-0 border-b border-[#F87171]/30 bg-[#3B1319] px-5 py-1.5 text-[11.5px] font-medium text-[#FCA5A5]"
          >
            {liveError}
          </div>
        )}

        <main className="flex min-h-0 flex-1 gap-4 overflow-hidden px-5 pt-3.5 pb-4">
          {/* Left-Center Main Desk (62% Width — 3 Stacked Editorial Cards) */}
          <div className="h-full min-h-0 w-[62%] min-w-0">
            <MainDeskColumn
              replay={activeReplay}
              sweepV12={SWEEP_V1_2}
              categoryId={categoryId}
              scenarioId={scenarioId}
              roundIndex={roundIndex}
              onRoundChange={(idx) => {
                setRoundIndex(idx);
                setIsPlaying(false);
              }}
              newsShock={newsShock}
            />
          </div>

          {/* Right Column (38% Width — Precinct Swarm Canvas + Live Ballot Wire / Diff) */}
          <div className="h-full min-h-0 w-[38%] min-w-[380px]">
            <RightIntelColumn
              replay={activeReplay}
              voters={voters}
              sweepV10={SWEEP_V1_0}
              sweepV11={SWEEP_V1_1}
              sweepV12={SWEEP_V1_2}
              categoryId={categoryId}
              scenarioId={scenarioId}
              roundIndex={roundIndex}
              newsShock={newsShock}
            />
          </div>
        </main>
      </div>
    </>
  );
}
