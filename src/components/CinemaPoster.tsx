import React, { useState } from 'react';
import { usableCoverUrl } from '../hooks/useCatalog';
import { Drama } from '../data/dramas';

interface CinemaPosterProps {
  drama: Drama;
  variant?: 'card' | 'stage' | 'thumb';
  showTitle?: boolean;
  animated?: boolean;
  className?: string;
}

const MotifArtwork: React.FC<{ drama: Drama; isStage?: boolean }> = ({
  drama,
  isStage = false,
}) => {
  const { palette, motif } = drama;
  const uid = `${drama.id}-${isStage ? 's' : 'c'}`;

  switch (motif) {
    case 'sword-moon':
      return (
        <svg
          viewBox="0 0 300 420"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={`moon-${uid}`} cx="62%" cy="28%" r="42%">
              <stop offset="0%" stopColor={palette.ink} stopOpacity="0.92" />
              <stop offset="32%" stopColor={palette.accent} stopOpacity="0.45" />
              <stop offset="100%" stopColor={palette.glow} stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`blade-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
              <stop offset="45%" stopColor={palette.accent} stopOpacity="0.6" />
              <stop offset="100%" stopColor={palette.accent} stopOpacity="0" />
            </linearGradient>
          </defs>
          <circle cx="190" cy="116" r="118" fill={`url(#moon-${uid})`} />
          <circle cx="192" cy="116" r="46" fill={palette.ink} opacity="0.88" />
          {/* Mist ridges */}
          <path
            d="M0 305 Q75 245 148 282 T300 250 L300 420 L0 420 Z"
            fill={palette.bgTo}
            opacity="0.72"
          />
          <path
            d="M0 340 Q105 285 205 325 T300 300 L300 420 L0 420 Z"
            fill="#07070B"
            opacity="0.92"
          />
          {/* Dramatic sword slash arc */}
          <path
            d="M36 268 Q154 150 278 72"
            stroke={`url(#blade-${uid})`}
            strokeWidth="3.2"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M52 290 Q168 178 270 112"
            stroke={palette.accent}
            strokeWidth="1"
            opacity="0.42"
            fill="none"
          />
          {/* Lone swordsman silhouette */}
          <path
            d="M124 342 L134 282 L144 268 L152 284 L162 342 Z"
            fill="#09080E"
          />
          <circle cx="143" cy="258" r="7.5" fill="#09080E" />
          <path
            d="M138 274 L106 320 L122 332 Z"
            fill="#141120"
            opacity="0.95"
          />
        </svg>
      );

    case 'crimson-palace':
      return (
        <svg
          viewBox="0 0 300 420"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={`lantern-${uid}`} cx="50%" cy="32%" r="48%">
              <stop offset="0%" stopColor={palette.accent} stopOpacity="0.75" />
              <stop offset="45%" stopColor={palette.glow} stopOpacity="0.35" />
              <stop offset="100%" stopColor={palette.bgTo} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="150" cy="135" r="140" fill={`url(#lantern-${uid})`} />
          {/* Palace eaves silhouette */}
          <path
            d="M-10 170 Q75 152 150 118 Q225 152 310 170 L310 190 Q220 170 150 144 Q80 170 -10 190 Z"
            fill="#110709"
            opacity="0.9"
          />
          {/* Hanging palace lantern */}
          <line x1="214" y1="156" x2="214" y2="196" stroke={palette.accent} strokeWidth="1.2" opacity="0.7" />
          <ellipse cx="214" cy="214" rx="14" ry="20" fill={palette.glow} opacity="0.9" />
          <ellipse cx="214" cy="214" rx="8" ry="13" fill={palette.ink} opacity="0.65" />
          {/* Moon window frame */}
          <circle
            cx="150"
            cy="230"
            r="96"
            fill="none"
            stroke={palette.accent}
            strokeWidth="1.2"
            opacity="0.22"
          />
          {/* Plum branch */}
          <path
            d="M0 245 Q65 215 112 225 Q138 230 165 206"
            stroke="#1A0B0E"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="96" cy="218" r="4" fill={palette.accent} opacity="0.8" />
          <circle cx="122" cy="224" r="3" fill={palette.ink} opacity="0.75" />
          <circle cx="152" cy="210" r="4.5" fill={palette.glow} opacity="0.85" />
          <path d="M0 325 L300 325 L300 420 L0 420 Z" fill="#0B0607" opacity="0.85" />
        </svg>
      );

    case 'neon-rain':
      return (
        <svg
          viewBox="0 0 300 420"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={`neon1-${uid}`} cx="28%" cy="30%" r="48%">
              <stop offset="0%" stopColor={palette.glow} stopOpacity="0.62" />
              <stop offset="100%" stopColor={palette.glow} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`neon2-${uid}`} cx="78%" cy="55%" r="45%">
              <stop offset="0%" stopColor={palette.accent} stopOpacity="0.52" />
              <stop offset="100%" stopColor={palette.accent} stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="300" height="420" fill={`url(#neon1-${uid})`} />
          <rect width="300" height="420" fill={`url(#neon2-${uid})`} />
          {/* Skyline silhouettes */}
          <g fill="#080910" opacity="0.85">
            <rect x="18" y="190" width="46" height="230" rx="2" />
            <rect x="76" y="140" width="54" height="280" rx="2" />
            <rect x="148" y="172" width="60" height="248" rx="2" />
            <rect x="224" y="122" width="58" height="298" rx="2" />
          </g>
          {/* Warm window bokeh */}
          <g opacity="0.65">
            <circle cx="96" cy="180" r="18" fill={palette.accent} opacity="0.22" />
            <circle cx="230" cy="196" r="26" fill={palette.glow} opacity="0.2" />
            <circle cx="164" cy="245" r="12" fill={palette.ink} opacity="0.35" />
            <rect x="92" y="164" width="22" height="2" fill={palette.accent} opacity="0.8" />
            <rect x="238" y="156" width="28" height="2" fill={palette.ink} opacity="0.7" />
          </g>
          {/* Subtle rain streaks */}
          <g stroke={palette.ink} strokeWidth="0.8" opacity="0.22">
            <line x1="45" y1="30" x2="32" y2="120" />
            <line x1="120" y1="15" x2="102" y2="140" />
            <line x1="210" y1="40" x2="194" y2="155" />
            <line x1="268" y1="20" x2="250" y2="130" />
          </g>
        </svg>
      );

    case 'golden-gourd':
      return (
        <svg
          viewBox="0 0 300 420"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={`aura-${uid}`} cx="50%" cy="42%" r="48%">
              <stop offset="0%" stopColor={palette.ink} stopOpacity="0.85" />
              <stop offset="40%" stopColor={palette.glow} stopOpacity="0.45" />
              <stop offset="100%" stopColor={palette.bgTo} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="150" cy="176" r="142" fill={`url(#aura-${uid})`} />
          {/* Sacred halo rings */}
          <circle cx="150" cy="176" r="78" fill="none" stroke={palette.accent} strokeWidth="1" opacity="0.4" />
          <circle cx="150" cy="176" r="106" fill="none" stroke={palette.accent} strokeWidth="0.8" strokeDasharray="4 8" opacity="0.32" />
          {/* Stylized gourd */}
          <circle cx="150" cy="146" r="24" fill={palette.accent} opacity="0.88" />
          <circle cx="150" cy="202" r="38" fill={palette.glow} opacity="0.88" />
          <circle cx="142" cy="194" r="14" fill={palette.ink} opacity="0.35" />
          {/* Cloud wisps */}
          <path d="M-10 315 Q80 280 155 305 T310 290 L310 420 L-10 420 Z" fill="#0D0A06" opacity="0.92" />
        </svg>
      );

    case 'cyber-rift':
      return (
        <svg
          viewBox="0 0 300 420"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={`planet-${uid}`} cx="52%" cy="34%" r="45%">
              <stop offset="0%" stopColor={palette.ink} stopOpacity="0.78" />
              <stop offset="42%" stopColor={palette.glow} stopOpacity="0.42" />
              <stop offset="100%" stopColor={palette.bgTo} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="155" cy="142" r="145" fill={`url(#planet-${uid})`} />
          {/* Orbital ring */}
          <ellipse
            cx="152"
            cy="152"
            rx="124"
            ry="32"
            transform="rotate(-18 152 152)"
            fill="none"
            stroke={palette.accent}
            strokeWidth="1.6"
            opacity="0.65"
          />
          <circle cx="152" cy="150" r="52" fill="#080D18" opacity="0.92" />
          <path
            d="M112 122 A52 52 0 0 1 196 130"
            fill="none"
            stroke={palette.ink}
            strokeWidth="2.4"
            opacity="0.82"
          />
          {/* Star dust */}
          <g fill={palette.ink} opacity="0.7">
            <circle cx="48" cy="64" r="1.5" />
            <circle cx="242" cy="78" r="2" />
            <circle cx="264" cy="198" r="1.4" />
            <circle cx="66" cy="212" r="1.8" />
          </g>
          <path d="M0 325 L125 270 L185 288 L300 248 L300 420 L0 420 Z" fill="#06080E" opacity="0.95" />
        </svg>
      );

    case 'velvet-rose':
      return (
        <svg
          viewBox="0 0 300 420"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={`rose-${uid}`} cx="50%" cy="38%" r="48%">
              <stop offset="0%" stopColor={palette.accent} stopOpacity="0.65" />
              <stop offset="50%" stopColor={palette.glow} stopOpacity="0.34" />
              <stop offset="100%" stopColor={palette.bgTo} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="150" cy="162" r="145" fill={`url(#rose-${uid})`} />
          {/* Soft floating silk ribbons */}
          <path
            d="M-20 260 C60 190 130 290 215 170 C255 112 290 120 320 100"
            fill="none"
            stroke={palette.accent}
            strokeWidth="22"
            opacity="0.14"
            strokeLinecap="round"
          />
          <path
            d="M-10 295 C78 210 146 315 232 195 C265 148 292 155 318 135"
            fill="none"
            stroke={palette.ink}
            strokeWidth="1.4"
            opacity="0.45"
          />
          {/* Minimalist rose emblem */}
          <circle cx="152" cy="164" r="34" fill={palette.glow} opacity="0.48" />
          <circle cx="158" cy="158" r="22" fill={palette.accent} opacity="0.52" />
          <circle cx="150" cy="164" r="10" fill={palette.ink} opacity="0.6" />
        </svg>
      );

    case 'rain-alley':
      return (
        <svg
          viewBox="0 0 300 420"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={`fog-${uid}`} cx="50%" cy="46%" r="50%">
              <stop offset="0%" stopColor={palette.accent} stopOpacity="0.56" />
              <stop offset="55%" stopColor={palette.glow} stopOpacity="0.2" />
              <stop offset="100%" stopColor={palette.bgTo} stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="300" height="420" fill={`url(#fog-${uid})`} />
          {/* Perspective alley walls */}
          <polygon points="0,0 112,152 112,320 0,420" fill="#070C0E" opacity="0.9" />
          <polygon points="300,0 188,152 188,320 300,420" fill="#070C0E" opacity="0.9" />
          {/* Distant clock face / headlight */}
          <circle cx="150" cy="166" r="22" fill={palette.ink} opacity="0.82" />
          <line x1="150" y1="166" x2="150" y2="152" stroke="#081214" strokeWidth="2" />
          <line x1="150" y1="166" x2="161" y2="171" stroke="#081214" strokeWidth="2" />
          {/* Wet road reflection */}
          <ellipse cx="150" cy="348" rx="46" ry="12" fill={palette.accent} opacity="0.22" />
        </svg>
      );

    case 'eclipse-throne':
      return (
        <svg
          viewBox="0 0 300 420"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={`ecl-${uid}`} cx="50%" cy="35%" r="48%">
              <stop offset="0%" stopColor={palette.accent} stopOpacity="0.85" />
              <stop offset="42%" stopColor={palette.glow} stopOpacity="0.4" />
              <stop offset="100%" stopColor={palette.bgTo} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="150" cy="148" r="140" fill={`url(#ecl-${uid})`} />
          <circle cx="150" cy="148" r="56" fill="#09070D" />
          <circle cx="150" cy="148" r="57.5" fill="none" stroke={palette.accent} strokeWidth="2.2" opacity="0.92" />
          {/* Architectural columns */}
          <rect x="42" y="190" width="16" height="230" fill="#0A070E" opacity="0.88" />
          <rect x="242" y="190" width="16" height="230" fill="#0A070E" opacity="0.88" />
          <path d="M90 360 L150 280 L210 360 L210 420 L90 420 Z" fill="#07050A" opacity="0.92" />
        </svg>
      );

    case 'vintage-lamp':
    case 'amber-letter':
      return (
        <svg
          viewBox="0 0 300 420"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={`warm-${uid}`} cx="50%" cy="36%" r="52%">
              <stop offset="0%" stopColor={palette.ink} stopOpacity="0.82" />
              <stop offset="40%" stopColor={palette.accent} stopOpacity="0.46" />
              <stop offset="100%" stopColor={palette.bgTo} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="150" cy="156" r="154" fill={`url(#warm-${uid})`} />
          {/* Window light cast */}
          <polygon points="88,82 212,82 252,310 48,310" fill={palette.accent} opacity="0.11" />
          {/* Warm lamp / wax seal circle */}
          <circle cx="150" cy="156" r="34" fill={palette.accent} opacity="0.28" />
          <circle cx="150" cy="156" r="15" fill={palette.ink} opacity="0.85" />
          <path d="M0 318 Q150 292 300 318 L300 420 L0 420 Z" fill="#0D0906" opacity="0.92" />
        </svg>
      );

    case 'mist-peak':
      return (
        <svg
          viewBox="0 0 300 420"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={`jade-${uid}`} cx="55%" cy="28%" r="48%">
              <stop offset="0%" stopColor={palette.ink} stopOpacity="0.72" />
              <stop offset="45%" stopColor={palette.glow} stopOpacity="0.34" />
              <stop offset="100%" stopColor={palette.bgTo} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="168" cy="118" r="138" fill={`url(#jade-${uid})`} />
          <path d="M0 245 Q60 160 120 225 T265 180 L300 220 L300 420 L0 420 Z" fill="#0D1916" opacity="0.75" />
          <path d="M0 305 Q110 235 190 295 T300 265 L300 420 L0 420 Z" fill="#070D0B" opacity="0.94" />
          <circle cx="168" cy="118" r="30" fill={palette.ink} opacity="0.76" />
        </svg>
      );

    case 'starlight-stage':
    default:
      return (
        <svg
          viewBox="0 0 300 420"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={`spot-${uid}`} cx="50%" cy="26%" r="52%">
              <stop offset="0%" stopColor={palette.ink} stopOpacity="0.75" />
              <stop offset="45%" stopColor={palette.glow} stopOpacity="0.38" />
              <stop offset="100%" stopColor={palette.bgTo} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="150" cy="112" r="150" fill={`url(#spot-${uid})`} />
          <polygon points="150,42 36,380 264,380" fill={palette.accent} opacity="0.09" />
          <circle cx="150" cy="150" r="64" fill="none" stroke={palette.accent} strokeWidth="0.9" opacity="0.28" />
          <circle cx="150" cy="150" r="96" fill="none" stroke={palette.ink} strokeWidth="0.6" opacity="0.16" />
        </svg>
      );
  }
};

export const CinemaPoster: React.FC<CinemaPosterProps> = ({
  drama,
  variant = 'card',
  showTitle = true,
  animated = false,
  className = '',
}) => {
  const { palette } = drama;
  const imageUrl = usableCoverUrl(drama.coverUrl);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      style={{
        background: `linear-gradient(155deg, ${palette.bgFrom} 0%, ${palette.bgMid} 52%, ${palette.bgTo} 100%)`,
      }}
    >
      <div className={`absolute inset-0 ${animated ? 'animate-ken-burns' : ''}`}>
        <MotifArtwork drama={drama} isStage={variant === 'stage'} />
        {imageUrl && failedUrl !== imageUrl && (
          <img
            src={imageUrl}
            alt=""
            referrerPolicy="no-referrer"
            decoding="async"
            loading={variant === 'stage' ? 'eager' : 'lazy'}
            className={`absolute inset-0 h-full w-full object-cover ${variant === 'stage' ? 'object-[center_35%]' : ''}`}
            onError={() => setFailedUrl(imageUrl)}
          />
        )}
      </div>

      {/* Subtle cinema film grain */}
      <div className="film-grain pointer-events-none absolute inset-0 opacity-60" />

      {/* Vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            variant === 'stage'
              ? 'radial-gradient(ellipse at center, transparent 36%, rgba(7,7,9,0.72) 100%)'
              : 'linear-gradient(180deg, rgba(7,7,9,0.08) 0%, rgba(7,7,9,0.16) 45%, rgba(7,7,9,0.88) 100%)',
        }}
      />

      {/* Editorial poster typography on cards */}
      {showTitle && (!imageUrl || failedUrl === imageUrl) && variant === 'card' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 flex flex-col justify-end">
          <div className="text-[10px] tracking-[0.22em] uppercase text-[#DCE1EA]/70 mb-1">
            {[drama.sourceFormatKnown === false ? null : drama.format, drama.genres[0]].filter(Boolean).join(' · ')}
          </div>
          <div
            className="font-display text-lg leading-snug font-semibold tracking-wide drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]"
            style={{ color: palette.ink }}
          >
            {drama.shortTitle}
          </div>
        </div>
      )}

      {showTitle && (!imageUrl || failedUrl === imageUrl) && variant === 'thumb' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-2">
          <div
            className="font-display text-[11px] font-semibold truncate drop-shadow"
            style={{ color: palette.ink }}
          >
            {drama.shortTitle}
          </div>
        </div>
      )}
    </div>
  );
};
