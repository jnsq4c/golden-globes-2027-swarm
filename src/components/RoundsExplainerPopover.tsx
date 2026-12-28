import React, { useEffect, useRef } from 'react';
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
      'KPMG distributes final ballots; holiday screener triage and baseline bloc preferences form.',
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
      'Late-December discourse, strategic consolidation, and any injected News Shock reshape tight races.',
  },
  {
    roundNumber: 4,
    phaseName: 'KPMG Ballot Lock',
    dateLabel: 'Jan 2, 2027 · 5 PM PT',
    summary:
      'Final ballots seal 24h before Critics Choice winners; trajectory converges to final Monte Carlo win odds.',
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
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, triggerSelector]);

  if (!isOpen) return null;

  const positionClass =
    variant === 'desktop-right'
      ? 'absolute right-0 top-[36px] z-50 w-[396px]'
      : variant === 'desktop-left'
      ? 'absolute left-0 top-[28px] z-50 w-[396px]'
      : 'relative z-50 mt-2 w-full';

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="What are Rounds R1 to R4"
      className={`${positionClass} rounded-2xl border border-[rgba(229,185,78,0.34)] bg-[#1B1612]/98 p-3 text-left shadow-[0_18px_42px_rgba(0,0,0,0.78)] backdrop-blur-xl`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#E5B94E]/35 bg-[#2B2115] text-[#E5B94E]">
            <CalendarClock className="h-3 w-3" />
          </span>
          <span className="font-eyebrow text-[10px] font-semibold tracking-wider text-[#F5DF9F]">
            4-ROUND VOTING TIMELINE (R1–R4)
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close rounds explainer"
          className="flex h-6 w-6 items-center justify-center rounded-full text-[#9B8E7E] hover:bg-[#2C241D] hover:text-[#F5EFE6] transition cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-1.5 text-[10.5px] leading-snug text-[#C8B9A3]">
        4 real Golden Globes voting milestones. <span className="text-[#E8DCC8]">R1–R3</span> blend
        live ballot momentum with Monte Carlo odds;{' '}
        <span className="text-[#F6D87A] font-medium">R4</span> locks final win probability.
      </p>

      <div className="mt-2 space-y-1">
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
                      onClose();
                    },
                  }
                : {})}
              className={`block w-full rounded-xl border px-2.5 py-1.5 text-left transition ${
                isCurrent
                  ? 'border-[#E5B94E]/50 bg-[#2A2014] shadow-[0_0_12px_rgba(229,185,78,0.12)]'
                  : 'border-[rgba(212,175,55,0.14)] bg-[#14100D]/80 hover:border-[rgba(229,185,78,0.32)] hover:bg-[#211B16]'
              } ${onSelectRound ? 'cursor-pointer' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono-tabular text-[9.5px] font-bold leading-none ${
                      isCurrent
                        ? 'bg-[#E5B94E] text-[#1A140B]'
                        : 'bg-[#2C241D] text-[#F5DF9F]'
                    }`}
                  >
                    R{item.roundNumber}
                  </span>
                  <span className="truncate text-[11px] font-semibold text-[#F5EFE6]">
                    {phaseName}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="font-mono-tabular text-[9.5px] text-[#9E8F7D]">
                    {dateLabel}
                  </span>
                  {isCurrent && (
                    <span className="rounded-full bg-[#E5B94E]/20 px-1.5 py-0.5 font-mono-tabular text-[8.5px] font-bold leading-none text-[#F6D87A]">
                      NOW
                    </span>
                  )}
                </div>
              </div>
              <p className="mt-0.5 text-[10px] leading-snug text-[#B8AA98]">
                {item.summary}
              </p>
            </Tag>
          );
        })}
      </div>

      {onSelectRound && (
        <div className="mt-1.5 border-t border-[rgba(212,175,55,0.12)] pt-1.5 text-[9.5px] text-[#8E8172]">
          Click any round above to jump directly to that milestone.
        </div>
      )}
    </div>
  );
};
