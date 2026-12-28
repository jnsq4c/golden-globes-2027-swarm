import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Eye, EyeOff, KeyRound, Loader2, X } from 'lucide-react';

interface LiveApiKeyPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  currentKey: string;
  isLoading: boolean;
  inlineNotice: string | null;
  onSubmitKey: (apiKey: string) => void;
  onClearKey: () => void;
  variant?: 'desktop' | 'mobile';
}

export const LiveApiKeyPopover: React.FC<LiveApiKeyPopoverProps> = ({
  isOpen,
  onClose,
  currentKey,
  isLoading,
  inlineNotice,
  onSubmitKey,
  onClearKey,
  variant = 'desktop',
}) => {
  const [draftKey, setDraftKey] = useState(currentKey);
  const [showKey, setShowKey] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftKey(currentKey);
      const id = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
  }, [isOpen, currentKey]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('#mode-toggle-live') || target?.closest('#mobile-mode-toggle')) {
        return;
      }
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        if (!isLoading) onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) onClose();
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const trimmed = draftKey.trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed || isLoading) return;
    onSubmitKey(trimmed);
  };

  const positionClass =
    variant === 'desktop'
      ? 'absolute right-0 top-[42px] z-50 w-[348px]'
      : 'relative z-50 mt-2 w-full';

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Run live Gemini simulation"
      className={`${positionClass} rounded-2xl border border-[rgba(229,185,78,0.34)] bg-[#1B1612]/98 p-3.5 text-left shadow-[0_18px_42px_rgba(0,0,0,0.78)] backdrop-blur-xl`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#E5B94E]/35 bg-[#2B2115] text-[#E5B94E]">
            <KeyRound className="h-3 w-3" />
          </span>
          <span className="font-eyebrow text-[10px] font-semibold tracking-wider text-[#F5DF9F]">
            LIVE GEMINI RUN · OPTIONAL KEY
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isLoading}
          aria-label="Close live key popover"
          className="flex h-6 w-6 items-center justify-center rounded-full text-[#9B8E7E] hover:bg-[#2C241D] hover:text-[#F5EFE6] transition cursor-pointer disabled:opacity-40"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2 text-[11.5px] leading-relaxed text-[#C8B9A3]">
        Public mode replays pre-baked frontier Gemini seeds at <span className="font-semibold text-[#F6D87A]">$0.00</span>.
        Enter your own Gemini API key to generate a fresh live run on{' '}
        <span className="font-mono-tabular text-[11px] text-[#E8DCC8]">gemini-3.5-flash-lite</span>.
      </p>

      <form onSubmit={handleSubmit} className="mt-2.5 space-y-2.5">
        <div className="relative flex items-center">
          <input
            ref={inputRef}
            id="byok-gemini-input"
            type={showKey ? 'text' : 'password'}
            value={draftKey}
            onChange={(e) => setDraftKey(e.target.value)}
            placeholder="Paste Gemini API key (AIza…)"
            autoComplete="off"
            spellCheck={false}
            disabled={isLoading}
            className="w-full rounded-xl border border-[rgba(212,175,55,0.24)] bg-[#120F0C] py-2 pl-3 pr-9 font-mono-tabular text-[11.5px] text-[#F5EFE6] placeholder:text-[#786D60] focus:border-[#E5B94E]/70 focus:outline-none disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => setShowKey((prev) => !prev)}
            aria-label={showKey ? 'Hide API key' : 'Show API key'}
            className="absolute right-2 flex h-6 w-6 items-center justify-center rounded-lg text-[#9B8E7E] hover:text-[#F5EFE6] transition cursor-pointer"
          >
            {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </div>

        {inlineNotice && (
          <div
            role="status"
            className="rounded-xl border border-[#D9465F]/35 bg-[#3B1319]/65 px-2.5 py-1.5 text-[11px] leading-snug text-[#F5B8C2]"
          >
            {inlineNotice}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <button
            id="byok-run-live-btn"
            type="submit"
            disabled={!trimmed || isLoading}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-[#F0CA6C] to-[#D4A236] px-3.5 py-1.5 text-[11.5px] font-bold text-[#1A140B] shadow-[0_2px_10px_rgba(229,185,78,0.24)] hover:brightness-105 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{isLoading ? 'Running live swarm…' : 'Run Live Simulation'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="rounded-full border border-[rgba(212,175,55,0.20)] bg-[#241E18] px-3 py-1.5 text-[11px] font-semibold text-[#C8B9A3] hover:bg-[#2C241D] hover:text-[#F5EFE6] transition cursor-pointer disabled:opacity-45"
          >
            $0 Replay
          </button>
        </div>
      </form>

      <div className="mt-2.5 flex items-center justify-between border-t border-[rgba(212,175,55,0.12)] pt-2 text-[10.5px] text-[#8E8172]">
        <span>Session-only · never stored</span>
        <div className="flex items-center gap-2.5">
          {currentKey && (
            <button
              type="button"
              onClick={() => {
                setDraftKey('');
                onClearKey();
              }}
              disabled={isLoading}
              className="text-[#C8B9A3] hover:text-[#F5EFE6] underline underline-offset-2 cursor-pointer disabled:opacity-40"
            >
              Clear key
            </button>
          )}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#E5B94E] hover:text-[#FFF2C2] transition"
          >
            <span>Get key</span>
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        </div>
      </div>
    </div>
  );
};
