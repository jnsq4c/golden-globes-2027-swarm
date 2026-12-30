import React from 'react';
import type { SeasonViewId } from '../data/seasonLedger';

const VIEW_WORDMARKS: Record<SeasonViewId, string> = {
  'golden-globes-2027': '84th GOLDEN GLOBES',
  'oscar-noms-2027': '99th OSCAR NOMS',
  'grammys-2027': '69th GRAMMYS',
  'season-scoreboard': '2027 AWARDS SWARM',
};

const INDEPENDENCE_DISCLAIMER =
  'Independent AI multi-agent simulation — not affiliated with Golden Globes, AMPAS, Recording Academy, or KPMG.';

interface GoldenGlobesMastheadProps {
  compact?: boolean;
  activeView?: SeasonViewId;
  onClick?: () => void;
}

/**
 * Chiseled 2027 Awards Season Broadcast Masthead
 * Crisp SVG globe-and-laurel emblem paired with Cinzel metallic champagne-to-burnished-gold
 * gradient wordmark and subtle bevel drop-shadow.
 */
export const GoldenGlobesMasthead: React.FC<GoldenGlobesMastheadProps> = ({
  compact = false,
  activeView = 'golden-globes-2027',
  onClick,
}) => {
  const wordmark = VIEW_WORDMARKS[activeView] ?? '84th GOLDEN GLOBES';
  const ariaText = onClick
    ? `${wordmark} — return to Golden Globes desk. ${INDEPENDENCE_DISCLAIMER}`
    : `${wordmark}. ${INDEPENDENCE_DISCLAIMER}`;

  const content = (
    <>
      {/* Crisp Globe-and-Laurel Statuette Emblem */}
      <svg
        viewBox="0 0 40 34"
        className={`${compact ? 'h-6 w-7' : 'h-6 w-7 min-[1400px]:h-7 min-[1400px]:w-8'} shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]`}
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ggGoldEmblem" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFF2C2" />
            <stop offset="48%" stopColor="#E5B94E" />
            <stop offset="100%" stopColor="#B88420" />
          </linearGradient>
          <linearGradient id="ggRibbon" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF6D6" />
            <stop offset="100%" stopColor="#C99228" />
          </linearGradient>
        </defs>

        {/* Left Laurel Wreath Branch */}
        <path
          d="M11.5 28.5C6.2 24.4 4.2 17.5 6.4 10.6C7.2 8.1 8.8 6 10.7 4.6"
          fill="none"
          stroke="url(#ggGoldEmblem)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <g fill="url(#ggGoldEmblem)">
          <ellipse cx="6.2" cy="22.8" rx="2.2" ry="1.05" transform="rotate(-35 6.2 22.8)" />
          <ellipse cx="4.8" cy="18.2" rx="2.3" ry="1.05" transform="rotate(-14 4.8 18.2)" />
          <ellipse cx="5.2" cy="13.4" rx="2.2" ry="1.0" transform="rotate(10 5.2 13.4)" />
          <ellipse cx="7.0" cy="8.9" rx="2.1" ry="0.95" transform="rotate(34 7.0 8.9)" />
          <ellipse cx="9.6" cy="5.7" rx="1.9" ry="0.9" transform="rotate(52 9.6 5.7)" />
          <ellipse cx="9.1" cy="26.1" rx="2.1" ry="0.95" transform="rotate(-55 9.1 26.1)" />
        </g>

        {/* Right Laurel Wreath Branch */}
        <path
          d="M28.5 28.5C33.8 24.4 35.8 17.5 33.6 10.6C32.8 8.1 31.2 6 29.3 4.6"
          fill="none"
          stroke="url(#ggGoldEmblem)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <g fill="url(#ggGoldEmblem)">
          <ellipse cx="33.8" cy="22.8" rx="2.2" ry="1.05" transform="rotate(35 33.8 22.8)" />
          <ellipse cx="35.2" cy="18.2" rx="2.3" ry="1.05" transform="rotate(14 35.2 18.2)" />
          <ellipse cx="34.8" cy="13.4" rx="2.2" ry="1.0" transform="rotate(-10 34.8 13.4)" />
          <ellipse cx="33.0" cy="8.9" rx="2.1" ry="0.95" transform="rotate(-34 33.0 8.9)" />
          <ellipse cx="30.4" cy="5.7" rx="1.9" ry="0.9" transform="rotate(-52 30.4 5.7)" />
          <ellipse cx="30.9" cy="26.1" rx="2.1" ry="0.95" transform="rotate(55 30.9 26.1)" />
        </g>

        {/* Central Golden Globe Sphere */}
        <circle
          cx="20"
          cy="12.5"
          r="6.8"
          fill="rgba(229, 185, 78, 0.14)"
          stroke="url(#ggGoldEmblem)"
          strokeWidth="1.45"
        />
        <ellipse
          cx="20"
          cy="12.5"
          rx="3.1"
          ry="6.8"
          fill="none"
          stroke="url(#ggGoldEmblem)"
          strokeWidth="1.05"
        />
        <path
          d="M13.5 12.5h13M14.6 9.3c3.2 1 7.6 1 10.8 0M14.6 15.7c3.2-1 7.6-1 10.8 0"
          fill="none"
          stroke="url(#ggGoldEmblem)"
          strokeWidth="0.9"
          opacity="0.9"
        />
        {/* Film-Strip Ribbon Sash */}
        <path
          d="M12.5 15.8C15.5 18.4 24.4 10.2 27.6 9.1"
          fill="none"
          stroke="url(#ggRibbon)"
          strokeWidth="1.65"
          strokeLinecap="round"
        />

        {/* Statuette Pedestal */}
        <path
          d="M18.2 19.6h3.6l0.9 8.2h-5.4l0.9-8.2Z"
          fill="url(#ggGoldEmblem)"
        />
        <rect x="15.2" y="27.8" width="9.6" height="2.6" rx="1" fill="url(#ggGoldEmblem)" />
      </svg>

      {/* Chiseled Metallic Cinzel Wordmark */}
      <span
        className={`m3e-masthead-wordmark whitespace-nowrap leading-none ${
          compact ? 'text-[14px]' : 'text-[14px] min-[1400px]:text-[17px]'
        }`}
      >
        {wordmark}
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={ariaText}
        aria-label={ariaText}
        className="flex items-center gap-1.5 min-[1400px]:gap-2 shrink-0 select-none rounded-xl py-1 pr-0.5 min-[1400px]:pr-1 text-left transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5B94E] cursor-pointer"
      >
        {content}
      </button>
    );
  }

  return (
    <div
      title={INDEPENDENCE_DISCLAIMER}
      aria-label={ariaText}
      className="flex items-center gap-1.5 min-[1400px]:gap-2 shrink-0 select-none"
    >
      {content}
    </div>
  );
};
