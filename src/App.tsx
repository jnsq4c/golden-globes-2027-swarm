import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SwarmCanvas } from './components/SwarmCanvas';
import { ScorecardPanel } from './components/ScorecardPanel';
import { PREBAKED_REPLAYS, SWEEP_BENCHMARK } from './data/replays';
import { buildHydratedVoters } from './sim/engine';
import type {
  CategoryId,
  ReplaySeed,
  ScenarioId,
  SyntheticVoter,
} from './sim/types';

export default function App() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>('baseline-consensus');
  const [categoryId, setCategoryId] = useState<CategoryId>('picture-drama');
  const [roundIndex, setRoundIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<0.5 | 1 | 2>(1);
  const [mode, setMode] = useState<'replay' | 'live'>('replay');
  const [liveReplays, setLiveReplays] = useState<Partial<Record<ScenarioId, ReplaySeed>>>({});
  const [isLiveLoading, setIsLiveLoading] = useState<boolean>(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  const activeReplay: ReplaySeed = useMemo(() => {
    if (mode === 'live' && liveReplays[scenarioId]) {
      return liveReplays[scenarioId]!;
    }
    return PREBAKED_REPLAYS[scenarioId];
  }, [mode, liveReplays, scenarioId]);

  // Keep reference to previous hydrated voters so smooth canvas positions persist
  const prevVotersRef = useRef<SyntheticVoter[] | undefined>(undefined);

  const voters = useMemo(() => {
    const hydrated = buildHydratedVoters(
      activeReplay,
      roundIndex,
      scenarioId,
      1120,
      960,
      prevVotersRef.current
    );
    prevVotersRef.current = hydrated;
    return hydrated;
  }, [activeReplay, roundIndex, scenarioId]);

  // Auto-advance through the 4 rounds on Frame 1 for immediate living motion
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = Math.round(4200 / playbackSpeed);
    const timer = window.setInterval(() => {
      setRoundIndex((prev) => (prev + 1) % activeReplay.rounds.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, playbackSpeed, activeReplay.rounds.length]);

  const runLiveSimulation = useCallback(async (targetScenario: ScenarioId) => {
    setIsLiveLoading(true);
    setLiveError(null);
    try {
      const resp = await fetch('/api/live-sim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId: targetScenario }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || `HTTP ${resp.status}`);
      }
      setLiveReplays((prev) => ({ ...prev, [targetScenario]: data as ReplaySeed }));
      setRoundIndex(0);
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
  }, []);

  const handleToggleMode = useCallback(() => {
    if (mode === 'replay') {
      setMode('live');
      if (!liveReplays[scenarioId]) {
        void runLiveSimulation(scenarioId);
      }
    } else {
      setMode('replay');
      setLiveError(null);
    }
  }, [mode, liveReplays, scenarioId, runLiveSimulation]);

  const handleSelectScenario = useCallback(
    (nextScenario: ScenarioId) => {
      setScenarioId(nextScenario);
      setRoundIndex(0);
      setIsPlaying(true);
      if (mode === 'live' && !liveReplays[nextScenario]) {
        void runLiveSimulation(nextScenario);
      }
    },
    [mode, liveReplays, runLiveSimulation]
  );

  const handleCycleSpeed = useCallback(() => {
    setPlaybackSpeed((prev) => (prev === 0.5 ? 1 : prev === 1 ? 2 : 0.5));
  }, []);

  return (
    <main className="flex h-screen w-screen overflow-hidden bg-[#0B0C0F] text-[#F2EDE4]">
      {/* Left 60%: Live Animated Voter Swarm HTML5 Canvas */}
      <section className="h-full w-[60%] min-w-0">
        <SwarmCanvas
          replay={activeReplay}
          voters={voters}
          categoryId={categoryId}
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
          onTriggerLiveRerun={() => void runLiveSimulation(scenarioId)}
        />
      </section>

      {/* Right 40%: Live Scorecard HUD */}
      <section className="h-full w-[40%] min-w-[420px]">
        <ScorecardPanel
          replay={activeReplay}
          sweepBenchmark={SWEEP_BENCHMARK}
          categoryId={categoryId}
          onSelectCategory={setCategoryId}
          scenarioId={scenarioId}
          onSelectScenario={handleSelectScenario}
          roundIndex={roundIndex}
          isLiveLoading={isLiveLoading}
        />
      </section>
    </main>
  );
}
