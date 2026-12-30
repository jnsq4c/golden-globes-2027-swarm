import type React from 'react';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

export interface InfoTooltipProps {
  title?: string;
  content: React.ReactNode;
  label?: string;
  children?: React.ReactNode;
  ariaLabel?: string;
  align?: 'left' | 'center' | 'right';
  side?: 'top' | 'bottom';
  className?: string;
  maxWidth?: number;
}

const VIEWPORT_EDGE_MARGIN = 12;
const TRIGGER_GAP = 8;

interface PopoverCoords {
  top: number;
  left: number;
  maxWidth: number;
  ready: boolean;
}

export function InfoTooltip({
  title,
  content,
  label,
  children,
  ariaLabel,
  align = 'center',
  side = 'top',
  className = '',
  maxWidth = 280,
}: InfoTooltipProps): React.JSX.Element {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const isOpen = hovered || pinned;

  const [coords, setCoords] = useState<PopoverCoords>({
    top: -9999,
    left: -9999,
    maxWidth,
    ready: false,
  });

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const closeAll = useCallback(() => {
    clearCloseTimer();
    setHovered(false);
    setPinned(false);
  }, [clearCloseTimer]);

  const scheduleHoverClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setHovered(false);
      closeTimerRef.current = null;
    }, 120);
  }, [clearCloseTimer]);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    const popoverEl = popoverRef.current;
    if (!triggerEl || !popoverEl) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const clampedMaxWidth = Math.max(
      180,
      Math.min(maxWidth, vw - VIEWPORT_EDGE_MARGIN * 2)
    );

    const rect = triggerEl.getBoundingClientRect();
    const popRect = popoverEl.getBoundingClientRect();
    const popW = Math.min(popRect.width || clampedMaxWidth, clampedMaxWidth);
    const popH = popRect.height || 64;

    const spaceAbove = rect.top - VIEWPORT_EDGE_MARGIN - TRIGGER_GAP;
    const spaceBelow = vh - rect.bottom - VIEWPORT_EDGE_MARGIN - TRIGGER_GAP;

    let resolvedSide: 'top' | 'bottom' = side;
    if (side === 'top' && spaceAbove < popH && spaceBelow > spaceAbove) {
      resolvedSide = 'bottom';
    } else if (side === 'bottom' && spaceBelow < popH && spaceAbove > spaceBelow) {
      resolvedSide = 'top';
    }

    let top =
      resolvedSide === 'top'
        ? rect.top - TRIGGER_GAP - popH
        : rect.bottom + TRIGGER_GAP;

    top = Math.max(
      VIEWPORT_EDGE_MARGIN,
      Math.min(top, vh - VIEWPORT_EDGE_MARGIN - popH)
    );

    let left: number;
    if (align === 'left') {
      left = rect.left;
    } else if (align === 'right') {
      left = rect.right - popW;
    } else {
      left = rect.left + rect.width / 2 - popW / 2;
    }

    left = Math.max(
      VIEWPORT_EDGE_MARGIN,
      Math.min(left, vw - VIEWPORT_EDGE_MARGIN - popW)
    );

    setCoords({
      top: Math.round(top),
      left: Math.round(left),
      maxWidth: clampedMaxWidth,
      ready: true,
    });
  }, [align, maxWidth, side]);

  useLayoutEffect(() => {
    if (!isOpen) {
      setCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    updatePosition();
  }, [isOpen, updatePosition, content, title]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeAll();
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        (triggerRef.current?.contains(target) || popoverRef.current?.contains(target))
      ) {
        return;
      }
      closeAll();
    };

    const handleReposition = () => {
      updatePosition();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen, closeAll, updatePosition]);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  const computedAriaLabel =
    ariaLabel ??
    (title ? `More info: ${title}` : label ? `More info about ${label}` : 'More information');

  const triggerClassName = children
    ? `inline-flex items-center gap-1 rounded-md text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5B94E] cursor-pointer ${className}`
    : label
      ? `inline-flex items-center gap-1 rounded-sm text-inherit transition-colors hover:text-[#F5EFE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5B94E] cursor-pointer ${className}`
      : `inline-flex items-center justify-center rounded-full p-1 text-[#B8AA98] transition-colors hover:bg-[#2C241D] hover:text-[#E5B94E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5B94E] cursor-pointer ${className}`;

  const popoverNode =
    isOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            id={tooltipId}
            role="tooltip"
            onPointerEnter={(e) => {
              if (e.pointerType !== 'touch') {
                clearCloseTimer();
                setHovered(true);
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== 'touch') {
                scheduleHoverClose();
              }
            }}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              maxWidth: `${coords.maxWidth}px`,
              visibility: coords.ready ? 'visible' : 'hidden',
            }}
            className="z-[90] rounded-xl border border-[rgba(218,179,98,0.28)] bg-[#241E18] px-3 py-2.5 text-left font-sans text-[12px] font-normal normal-case leading-[1.45] tracking-normal text-[#D4C8B8] shadow-[0_14px_34px_rgba(0,0,0,0.68)]"
          >
            {title && (
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#E5B94E]">
                {title}
              </div>
            )}
            <div className="text-[12px] leading-[1.45] text-[#D4C8B8]">{content}</div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={isOpen}
        aria-label={computedAriaLabel}
        aria-describedby={isOpen ? tooltipId : undefined}
        onPointerEnter={(e) => {
          if (e.pointerType !== 'touch') {
            clearCloseTimer();
            setHovered(true);
          }
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'touch') {
            scheduleHoverClose();
          }
        }}
        onFocus={() => {
          clearCloseTimer();
          setHovered(true);
        }}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null;
          if (
            next &&
            (triggerRef.current?.contains(next) || popoverRef.current?.contains(next))
          ) {
            return;
          }
          closeAll();
        }}
        onClick={(e) => {
          e.stopPropagation();
          clearCloseTimer();
          setPinned((prev) => {
            const next = !prev;
            if (!next) {
              setHovered(false);
            }
            return next;
          });
        }}
        className={triggerClassName.trim()}
      >
        {children ? (
          children
        ) : label ? (
          <>
            <span className="border-b border-dotted border-[rgba(229,185,78,0.55)] pb-[0.5px]">
              {label}
            </span>
            <Info
              className="h-3 w-3 shrink-0 text-[#E5B94E]/85"
              aria-hidden="true"
            />
          </>
        ) : (
          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
      </button>
      {popoverNode}
    </>
  );
}
