import React, { useCallback, useEffect, useRef, useState } from 'react';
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

  const handleCloseWithFocusRestore = useCallback(() => {
    onClose();
    const selector = variant === 'desktop' ? '#mode-toggle-live' : '#mobile-mode-toggle';
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(selector)?.focus();
    });
  }, [onClose, variant]);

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
      if (e.key === 'Escape' && !isLoading) handleCloseWithFocusRestore();
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isLoading, onClose, handleCloseWithFocusRestore]);

  if (!isOpen) return null;

  const trimmed = draftKey.trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed || isLoading) return;
    onSubmitKey(trimmed);
  };

  const positionClass =
    variant === 'desktop'
      ? 'absolute right-0 top-[44px] z-50 w-[364px]'
      : 'relative z-50 mt-2 w-full';

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Run live Gemini simulation"
      className={`${positionClass} rounded-2xl border border-[rgba(229,185,78,0.34)] bg-[#241E18]/98 p-4 text-left shadow-[0_18px_42px_rgba(0,0,0,0.78)] backdrop-blur-xl`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E5B94E]/35 bg-[#2B2115] text-[#E5B94E]">
            <KeyRound className="h-3.5 w-3.5" />
          </span>
          <span className="font-eyebrow text-[11px] font-semibold text-[#F5DF9F]">
            LIVE GEMINI RUN · OPTIONAL KEY
          </span>
        </div>
        <button
          type="button"
          onClick={handleCloseWithFocusRestore}
          disabled={isLoading}
          aria-label="Close live key popover"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[#B8AA98] hover:bg-[#2C241D] hover:text-[#F5EFE6] transition cursor-pointer disabled:opacity-40"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2.5 text-[12px] leading-relaxed text-[#D4C8B8]">
        Replay mode plays pre-computed Gemini runs at{' '}
        <span className="font-mono-tabular font-semibold text-[#F6D87A]">$0.0000</span>. Paste
        your own Gemini API key to generate a fresh live swarm on{' '}
        <span className="font-mono-tabular text-[11.5px] text-[#F5EFE6]">
          gemini-3.5-flash-lite
        </span>{' '}
        (<span className="font-semibold text-[#F6D87A]">~$0.01–$0.02/run</span>).
      </p>

      <form onSubmit={handleSubmit} className="mt-3 space-y-2.5">
        <div className="relative flex items-center">
          <label htmlFor="byok-gemini-input" className="sr-only">
            Gemini API Key
          </label>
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
            className="w-full rounded-xl border border-[rgba(212,175,55,0.28)] bg-[#120F0C] py-2 pl-3 pr-10 font-mono-tabular text-[12px] text-[#F5EFE6] placeholder:text-[#9E8F7D] focus:border-[#E5B94E]/75 focus:outline-none disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => setShowKey((prev) => !prev)}
            aria-label={showKey ? 'Hide API key' : 'Show API key'}
            className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-lg text-[#B8AA98] hover:text-[#F5EFE6] transition cursor-pointer"
          >
            {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </div>

        {inlineNotice && (
          <div
            role="status"
            className="rounded-xl border border-[#D9465F]/40 bg-[#3B1319]/75 px-3 py-2 text-[11.5px] leading-snug text-[#F5B8C2]"
          >
            {inlineNotice}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <button
            id="byok-run-live-btn"
            type="submit"
            disabled={!trimmed || isLoading}
            className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-[#F0CA6C] to-[#D4A236] px-4 text-[12px] font-bold text-[#1A140B] shadow-[0_2px_10px_rgba(229,185,78,0.24)] hover:brightness-105 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{isLoading ? 'Running live swarm…' : 'Run Live Simulation'}</span>
          </button>

          <button
            type="button"
            onClick={handleCloseWithFocusRestore}
            disabled={isLoading}
            className="h-9 rounded-full border border-[rgba(212,175,55,0.22)] bg-[#191511] px-3.5 text-[11.5px] font-semibold text-[#D4C8B8] hover:bg-[#2C241D] hover:text-[#F5EFE6] transition cursor-pointer disabled:opacity-45"
          >
            $0 Replay
          </button>
        </div>
      </form>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(212,175,55,0.14)] pt-2.5 text-[11px] leading-snug text-[#9E8F7D]">
        <span>In-memory only · sent per-run to Google Gemini · never stored</span>
        <div className="flex items-center gap-3">
          {currentKey && (
            <button
              type="button"
              onClick={() => {
                setDraftKey('');
                onClearKey();
              }}
              disabled={isLoading}
              className="text-[#D4C8B8] hover:text-[#F5EFE6] underline underline-offset-2 cursor-pointer disabled:opacity-40"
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
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        </div>
      </div>
    </div>
  );
};
