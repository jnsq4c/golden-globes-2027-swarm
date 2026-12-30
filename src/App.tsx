import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { ElectionDeskHeader } from './components/ElectionDeskHeader';
import { HeadToHeadSideCard } from './components/HeadToHeadSideCard';
import { MainDeskColumn } from './components/MainDeskColumn';
import { RightIntelColumn } from './components/RightIntelColumn';
import { MobileTradingShell } from './components/MobileTradingShell';
import { SeasonScoreboard } from './components/SeasonScoreboard';
import { ScaffoldEventView } from './components/ScaffoldEventView';
import type { SeasonViewId } from './data/seasonLedger';
import {
  BASELINE_REPLAY,
  SWEEP_V1_0,
  SWEEP_V1_1,
  SWEEP_V1_2,
  loadPrebakedReplay,
} from './data/replays';
import { applyNewsShockToReplay, buildHydratedVoters } from './sim/engine';
import type {
  CategoryId,
  NewsShockId,
  ReplaySeed,
  ScenarioId,
  SyntheticVoter,
} from './sim/types';

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );

  useEffect(() => {
    const mql = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export default function App() {
  const isDesktop = useIsDesktop();
  const [activeView, setActiveView] = useState<SeasonViewId>('golden-globes-2027');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('baseline-consensus');
  const [categoryId, setCategoryId] = useState<CategoryId>('picture-drama');
  const [newsShock, setNewsShock] = useState<NewsShockId>('NONE');
  const [roundIndex, setRoundIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<0.5 | 1 | 2>(1);
  const [mode, setMode] = useState<'replay' | 'live'>('replay');
  const [loadedReplays, setLoadedReplays] = useState<Partial<Record<ScenarioId, ReplaySeed>>>({
    'baseline-consensus': BASELINE_REPLAY,
  });
  const [liveReplays, setLiveReplays] = useState<Record<string, ReplaySeed>>({});
  const [isLiveLoading, setIsLiveLoading] = useState<boolean>(false);
  const [serverLiveReady, setServerLiveReady] = useState<boolean>(false);
  const [byokKey, setByokKey] = useState<string>('');
  const [isByokOpen, setIsByokOpen] = useState<boolean>(false);
  const [byokNotice, setByokNotice] = useState<string | null>(null);
  const [liveToast, setLiveToast] = useState<string | null>(null);

  // Quietly probe /api/health so clicking LIVE API on public deployments opens the BYOK popover cleanly without a failed request
  useEffect(() => {
    let cancelled = false;
    void fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.liveApiConfigured === 'boolean') {
          setServerLiveReady(data.liveApiConfigured);
        }
      })
      .catch(() => {
        // Silent fallback: public/static mode defaults to BYOK popover
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-dismiss subtle transient toast notices after 6s
  useEffect(() => {
    if (!liveToast) return;
    const timer = window.setTimeout(() => setLiveToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [liveToast]);

  // Lazy-load secondary scenario replays when selected
  useEffect(() => {
    if (loadedReplays[scenarioId]) return;
    let cancelled = false;
    void loadPrebakedReplay(scenarioId).then((seed) => {
      if (!cancelled) {
        setLoadedReplays((prev) => ({ ...prev, [scenarioId]: seed }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [scenarioId, loadedReplays]);

  const liveKey = `${scenarioId}::${newsShock}`;

  const activeReplay: ReplaySeed = useMemo(() => {
    if (mode === 'live' && liveReplays[liveKey]) {
      return liveReplays[liveKey];
    }
    const base = loadedReplays[scenarioId] ?? BASELINE_REPLAY;
    return applyNewsShockToReplay(base, scenarioId, newsShock, true);
  }, [mode, liveReplays, liveKey, loadedReplays, scenarioId, newsShock]);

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
    async (
      targetScenario: ScenarioId,
      targetShock: NewsShockId,
      keyOverride?: string
    ) => {
      const effectiveKey = (keyOverride ?? byokKey).trim();
      setIsLiveLoading(true);
      setByokNotice(null);
      setLiveToast(null);
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (effectiveKey) {
          headers['X-Gemini-Api-Key'] = effectiveKey;
        }
        const resp = await fetch('/api/live-sim', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            scenarioId: targetScenario,
            newsShock: targetShock,
            enableDiscourseLayer: true,
          }),
        });
        let data: Record<string, unknown> | null = null;
        try {
          data = (await resp.json()) as Record<string, unknown>;
        } catch {
          data = null;
        }
        if (!resp.ok) {
          const code = typeof data?.code === 'string' ? data.code : '';
          const msg =
            typeof data?.error === 'string'
              ? data.error
              : 'Live run could not start right now. Continuing in $0.0000 Replay mode.';
          if (
            code === 'API_KEY_REQUIRED' ||
            code === 'INVALID_API_KEY' ||
            resp.status === 401
          ) {
            if (!serverLiveReady) setByokKey('');
            setIsByokOpen(true);
            setByokNotice(msg);
          } else if (isByokOpen || Boolean(keyOverride)) {
            setByokNotice(msg);
          } else {
            setLiveToast(msg);
          }
          setMode('replay');
          return;
        }
        const key = `${targetScenario}::${targetShock}`;
        if (effectiveKey) {
          setByokKey(effectiveKey);
        }
        setLiveReplays((prev) => ({ ...prev, [key]: data as unknown as ReplaySeed }));
        setMode('live');
        setIsByokOpen(false);
        setByokNotice(null);
        setRoundIndex(targetShock !== 'NONE' ? 2 : 0);
        setIsPlaying(true);
      } catch {
        const msg = 'Live connection interrupted. Continuing smoothly in $0.0000 Replay mode.';
        if (isByokOpen || Boolean(keyOverride)) {
          setByokNotice(msg);
        } else {
          setLiveToast(msg);
        }
        setMode('replay');
      } finally {
        setIsLiveLoading(false);
      }
    },
    [byokKey, isByokOpen, serverLiveReady]
  );

  const handleToggleMode = useCallback(() => {
    if (mode === 'replay') {
      if (liveReplays[liveKey]) {
        setMode('live');
        setIsByokOpen(false);
        setLiveToast(null);
        return;
      }
      if (serverLiveReady || byokKey.trim().length > 0) {
        setMode('live');
        void runLiveSimulation(scenarioId, newsShock);
      } else {
        setByokNotice(null);
        setIsByokOpen((open) => !open);
      }
    } else {
      setMode('replay');
      setIsByokOpen(false);
      setLiveToast(null);
    }
  }, [mode, liveReplays, liveKey, serverLiveReady, byokKey, scenarioId, newsShock, runLiveSimulation]);

  const handleSubmitByokKey = useCallback(
    (apiKey: string) => {
      const cleaned = apiKey.trim();
      if (!cleaned) return;
      if (cleaned.length < 16 || /\s/.test(cleaned)) {
        setByokNotice(
          'That does not look like a valid Gemini API key. Check the key or continue in $0.0000 Replay mode.'
        );
        return;
      }
      setByokNotice(null);
      void runLiveSimulation(scenarioId, newsShock, cleaned);
    },
    [scenarioId, newsShock, runLiveSimulation]
  );

  const handleClearByokKey = useCallback(() => {
    setByokKey('');
    setByokNotice(null);
    if (!serverLiveReady && mode === 'live') {
      setMode('replay');
    }
  }, [serverLiveReady, mode]);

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

  if (!isDesktop) {
    /* Mobile (<1024px): Obsidian-Bronze Dark Gala Mobile Shell */
    return (
      <MobileTradingShell
        activeView={activeView}
        onSelectView={setActiveView}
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
        liveToast={liveToast}
        onDismissToast={() => setLiveToast(null)}
        byokKey={byokKey}
        isByokOpen={isByokOpen}
        byokNotice={byokNotice}
        onCloseByok={() => {
          setIsByokOpen(false);
          setByokNotice(null);
        }}
        onSubmitByokKey={handleSubmitByokKey}
        onClearByokKey={handleClearByokKey}
        onToggleMode={handleToggleMode}
        newsShock={newsShock}
        onNewsShockChange={handleNewsShockChange}
      />
    );
  }

  /* Desktop (>=1024px): Material 3 Expressive Black-Tie 2027 Awards Season Engine Desk */
  return (
    <div className="flex min-h-screen w-full flex-col bg-[#120F0C] text-[#F5EFE6]">
      <ElectionDeskHeader
        activeView={activeView}
        onSelectView={setActiveView}
        replay={activeReplay}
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
        onToggleMode={handleToggleMode}
        onTriggerLiveRerun={() => void runLiveSimulation(scenarioId, newsShock)}
        byokKey={byokKey}
        serverLiveReady={serverLiveReady}
        isByokOpen={isByokOpen}
        byokNotice={byokNotice}
        onOpenByok={() => {
          setByokNotice(null);
          setIsByokOpen(true);
        }}
        onCloseByok={() => {
          setIsByokOpen(false);
          setByokNotice(null);
        }}
        onSubmitByokKey={handleSubmitByokKey}
        onClearByokKey={handleClearByokKey}
        newsShock={newsShock}
        onNewsShockChange={handleNewsShockChange}
      />

      {activeView === 'season-scoreboard' ? (
        <SeasonScoreboard onSelectEventView={setActiveView} />
      ) : activeView === 'oscar-noms-2027' || activeView === 'grammys-2027' ? (
        <ScaffoldEventView
          eventId={activeView}
          onOpenScoreboard={() => setActiveView('season-scoreboard')}
          onReturnToGlobes={() => setActiveView('golden-globes-2027')}
        />
      ) : (
        <main className="mx-auto grid w-full max-w-[1560px] flex-1 grid-cols-1 items-start gap-6 px-6 pt-5 pb-14 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_328px]">
          <div className="flex min-w-0 flex-col gap-6">
            {/* Editorial Scroll Guide & Chapter Jump Bar */}
            <nav
              aria-label="Forecast story chapters"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[rgba(218,179,98,0.16)] bg-[#191511]/90 px-4 py-2.5 text-[12px]"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-eyebrow text-[11px] font-semibold text-[#E5B94E]">
                  Interactive Walkthrough
                </span>
                {[
                  { href: '#section-envelope-split', label: '01 · Envelope Split' },
                  { href: '#section-trajectory', label: '02 · R1–R4 Trajectory' },
                  { href: '#section-market-matrix', label: '03 · Market Matrix' },
                  { href: '#section-voter-swarm', label: '04 · 200-Voter Swarm' },
                  { href: '#section-ballot-wire', label: '05 · Ballot Wire & Calibration' },
                ].map((chapter) => (
                  <a
                    key={chapter.href}
                    href={chapter.href}
                    className="rounded-full border border-[rgba(218,179,98,0.16)] bg-[#211B16] px-2.5 py-1 text-[11px] font-medium text-[#D4C8B8] transition hover:border-[#E5B94E]/45 hover:bg-[#2A221A] hover:text-[#FFF2C2]"
                  >
                    {chapter.label}
                  </a>
                ))}
              </div>
              <span className="text-[11px] text-[#9E8F7D]">
                Scroll down to inspect how the 200-voter swarm reached this call ↓
              </span>
            </nav>

            {/* Chapters 01–03: Golden Envelope Odds Split, R1–R4 Trajectory & Full Market Matrix */}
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
              mode={mode}
            />

            {/* Chapters 04–05: Interactive 200-Voter Swarm Canvas, Private Ballot Wire & Model Calibration */}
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
              mode={mode}
            />
          </div>

          {/* Sticky Floating Right Rail: Live Swarm vs. Kalshi Head-to-Head */}
          <HeadToHeadSideCard
            replay={activeReplay}
            sweepV12={SWEEP_V1_2}
            activeCategoryId={categoryId}
            onSelectCategory={setCategoryId}
            scenarioId={scenarioId}
            roundIndex={roundIndex}
            newsShock={newsShock}
            mode={mode}
          />
        </main>
      )}

      {liveToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-6 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border border-[rgba(218,179,98,0.28)] bg-[#241E18]/98 px-3.5 py-2.5 text-[12px] text-[#D4C8B8] shadow-[0_14px_34px_rgba(0,0,0,0.68)] backdrop-blur-xl"
        >
          <span>{liveToast}</span>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            aria-label="Dismiss notice"
            className="shrink-0 rounded-full p-1 text-[#9E8F7D] hover:bg-[#2C241D] hover:text-[#F5EFE6] transition cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
