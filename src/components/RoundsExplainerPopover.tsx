import React, { useCallback, useEffect, useRef } from 'react';
import { CalendarClock, X } from 'lucide-react';
import type { ReplaySeed } from '../sim/types';

export interface RoundExplainerMeta {
  roundNumber: number;
  phaseName: string;
  dateLabel: string;
  summary: string;
}

export const ROUND_EXPLAINER_ITEMS: RoundExplainerMeta[] = [
  {
    roundNumber: 1,
    phaseName: 'Ballots Drop',
    dateLabel: 'Dec 18, 2026',
    summary:
      'KPMG (the Globes’ independent accounting firm) opens final ballots; holiday screener triage and baseline bloc priors form.',
  },
  {
    roundNumber: 2,
    phaseName: 'Precursor Wave',
    dateLabel: 'Dec 22, 2026',
    summary:
      'Early critics prizes and international press honors ripple across regional voting desks.',
  },
  {
    roundNumber: 3,
    phaseName: 'Coalition Pivot',
    dateLabel: 'Dec 28, 2026',
    summary:
      'Late-December discourse, strategic consolidation, and any injected what-if News Shock reshape tight races.',
  },
  {
    roundNumber: 4,
    phaseName: 'KPMG Ballot Lock',
    dateLabel: 'Jan 2, 2027 · 5 PM PT',
    summary:
      'Official KPMG lock seals ballots 24h before Critics Choice winners (strict causal firewall); trajectory converges to final Monte Carlo win odds.',
  },
];

interface RoundsExplainerPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  currentRoundIndex: number;
  rounds?: ReplaySeed['rounds'];
  onSelectRound?: (roundIndex: number) => void;
  variant?: 'desktop-right' | 'desktop-left' | 'mobile';
  triggerSelector?: string;
}

export const RoundsExplainerPopover: React.FC<RoundsExplainerPopoverProps> = ({
  isOpen,
  onClose,
  currentRoundIndex,
  rounds,
  onSelectRound,
  variant = 'desktop-right',
  triggerSelector,
}) => {
  const panelRef = useRef<HTMLDivElement | null>(null);

  const handleCloseWithFocusRestore = useCallback(() => {
    onClose();
    if (triggerSelector) {
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>(triggerSelector)?.focus();
      });
    }
  }, [onClose, triggerSelector]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (triggerSelector && target?.closest(triggerSelector)) return;
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseWithFocusRestore();
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, triggerSelector, handleCloseWithFocusRestore]);

  if (!isOpen) return null;

  const positionClass =
    variant === 'desktop-right'
      ? 'absolute right-0 top-[40px] z-50 w-[420px]'
      : variant === 'desktop-left'
      ? 'absolute left-0 top-[32px] z-50 w-[420px]'
      : 'relative z-50 mt-2 w-full';

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="What are Rounds R1 to R4"
      className={`${positionClass} rounded-2xl border border-[rgba(229,185,78,0.34)] bg-[#241E18]/98 p-4 text-left shadow-[0_18px_42px_rgba(0,0,0,0.78)] backdrop-blur-xl`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E5B94E]/35 bg-[#2B2115] text-[#E5B94E]">
            <CalendarClock className="h-3.5 w-3.5" />
          </span>
          <span className="font-eyebrow text-[11px] font-semibold text-[#F5DF9F]">
            4-ROUND VOTING TIMELINE (R1–R4)
          </span>
        </div>
        <button
          type="button"
          onClick={handleCloseWithFocusRestore}
          aria-label="Close rounds explainer"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[#B8AA98] hover:bg-[#2C241D] hover:text-[#F5EFE6] transition cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2 text-[12px] leading-relaxed text-[#D4C8B8]">
        4 real Golden Globes voting milestones (Dec 18 – Jan 2).{' '}
        <span className="font-medium text-[#F5EFE6]">R1–R3</span> blend live single-run ballot
        share (<span className="font-mono-tabular">65%</span>) with Monte Carlo win odds (
        <span className="font-mono-tabular">35%</span>);{' '}
        <span className="font-semibold text-[#F6D87A]">R4</span> locks at KPMG’s official ballot
        deadline — 24h before Critics Choice winners so later shows cannot leak into votes.
      </p>

      <div className="mt-3 space-y-1.5">
        {ROUND_EXPLAINER_ITEMS.map((item, idx) => {
          const replayRound = rounds?.[idx];
          const phaseName = replayRound?.phaseName || item.phaseName;
          const dateLabel = replayRound?.dateLabel || item.dateLabel;
          const isCurrent = idx === currentRoundIndex;
          const Tag = onSelectRound ? 'button' : 'div';

          return (
            <Tag
              key={item.roundNumber}
              {...(onSelectRound
                ? {
                    type: 'button' as const,
                    onClick: () => {
                      onSelectRound(idx);
                      handleCloseWithFocusRestore();
                    },
                  }
                : {})}
              className={`block w-full rounded-xl border px-3 py-2 text-left transition ${
                isCurrent
                  ? 'border-[#E5B94E]/55 bg-[#2A2014] shadow-[0_0_12px_rgba(229,185,78,0.12)]'
                  : 'border-[rgba(212,175,55,0.16)] bg-[#191511]/90 hover:border-[rgba(229,185,78,0.34)] hover:bg-[#2C241D]'
              } ${onSelectRound ? 'cursor-pointer' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono-tabular text-[11px] font-bold leading-none ${
                      isCurrent
                        ? 'bg-[#E5B94E] text-[#1A140B]'
                        : 'bg-[#2C241D] text-[#F5DF9F]'
                    }`}
                  >
                    R{item.roundNumber}
                  </span>
                  <span className="truncate text-[12px] font-semibold text-[#F5EFE6]">
                    {phaseName}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="font-mono-tabular text-[11px] text-[#B8AA98]">
                    {dateLabel}
                  </span>
                  {isCurrent && (
                    <span className="rounded-full bg-[#E5B94E]/22 px-2 py-0.5 font-mono-tabular text-[11px] font-bold leading-none text-[#F6D87A]">
                      NOW
                    </span>
                  )}
                </div>
              </div>
              <p className="mt-1 text-[11.5px] leading-snug text-[#B8AA98]">
                {item.summary}
              </p>
            </Tag>
          );
        })}
      </div>

      {onSelectRound && (
        <div className="mt-2.5 border-t border-[rgba(212,175,55,0.14)] pt-2 text-[11px] text-[#9E8F7D]">
          Click any round above to jump directly to that milestone.
        </div>
      )}
    </div>
  );
};
