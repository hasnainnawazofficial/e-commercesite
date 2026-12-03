import { useState } from 'react';
import { Watch } from 'lucide-react';

interface WatchVisualProps {
  src: string;
  alt: string;
  className?: string;
}

export function WatchVisual({ src, alt, className = '' }: WatchVisualProps) {
  const [failed, setFailed] = useState(false);

  if (src === 'svg:moonphase-gold') {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative w-full h-full flex items-center justify-center bg-gradient-to-br from-[#1A1815] via-[#101012] to-[#080809] overflow-hidden ${className}`}
      >
        <svg viewBox="0 0 360 270" className="w-full h-full max-w-[320px] max-h-[240px]" aria-hidden="true">
          <defs>
            <radialGradient id="dialMoon" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#090D16" />
            </radialGradient>
            <linearGradient id="goldCase" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#E7CE90" />
              <stop offset="50%" stopColor="#C8A253" />
              <stop offset="100%" stopColor="#8C6B28" />
            </linearGradient>
          </defs>
          <rect x="148" y="8" width="64" height="58" rx="6" fill="#17171B" stroke="#2D2D34" />
          <rect x="148" y="204" width="64" height="58" rx="6" fill="#17171B" stroke="#2D2D34" />
          <circle cx="180" cy="135" r="82" fill="url(#goldCase)" />
          <circle cx="180" cy="135" r="74" fill="url(#dialMoon)" stroke="#E7CE90" strokeWidth="1" />
          <rect x="261" y="125" width="10" height="20" rx="3" fill="url(#goldCase)" />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <line
              key={deg}
              x1="180"
              y1="67"
              x2="180"
              y2={deg % 90 === 0 ? '77' : '73'}
              stroke="#E7CE90"
              strokeWidth={deg % 90 === 0 ? '2' : '1.2'}
              transform={`rotate(${deg} 180 135)`}
            />
          ))}
          <path d="M150 154 A30 30 0 0 1 210 154 Z" fill="#0B132B" stroke="#C8A253" strokeWidth="1" />
          <circle cx="176" cy="144" r="9" fill="#E7CE90" />
          <circle cx="180" cy="142" r="7.5" fill="#0B132B" />
          <circle cx="194" cy="140" r="1.2" fill="#E7CE90" />
          <circle cx="163" cy="145" r="1" fill="#E7CE90" />
          <line x1="180" y1="135" x2="180" y2="90" stroke="#F5E6C4" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="180" y1="135" x2="215" y2="118" stroke="#C8A253" strokeWidth="2" strokeLinecap="round" />
          <circle cx="180" cy="135" r="3.5" fill="#E7CE90" />
        </svg>
      </div>
    );
  }

  if (src === 'svg:gmt-obsidian') {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative w-full h-full flex items-center justify-center bg-gradient-to-br from-[#191A1E] via-[#101114] to-[#070708] overflow-hidden ${className}`}
      >
        <svg viewBox="0 0 360 270" className="w-full h-full max-w-[320px] max-h-[240px]" aria-hidden="true">
          <defs>
            <linearGradient id="steelBand" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3F3F46" />
              <stop offset="50%" stopColor="#A1A1AA" />
              <stop offset="100%" stopColor="#3F3F46" />
            </linearGradient>
            <linearGradient id="bezelGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#DFC27D" />
              <stop offset="100%" stopColor="#8F6E2B" />
            </linearGradient>
          </defs>
          <rect x="142" y="6" width="76" height="60" rx="4" fill="url(#steelBand)" />
          <rect x="142" y="204" width="76" height="60" rx="4" fill="url(#steelBand)" />
          <circle cx="180" cy="135" r="84" fill="#27272A" stroke="#71717A" strokeWidth="2" />
          <circle cx="180" cy="135" r="76" fill="#0B0B0D" stroke="url(#bezelGold)" strokeWidth="4" />
          <circle cx="180" cy="135" r="64" fill="#121215" />
          <rect x="263" y="123" width="11" height="24" rx="3" fill="#A1A1AA" />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <rect
              key={deg}
              x="178.5"
              y="76"
              width="3"
              height={deg % 90 === 0 ? '10' : '6'}
              rx="1"
              fill="#F4F4F5"
              transform={`rotate(${deg} 180 135)`}
            />
          ))}
          <line x1="180" y1="135" x2="136" y2="112" stroke="#C8A253" strokeWidth="2" strokeLinecap="round" />
          <polygon points="130,109 140,108 136,117" fill="#C8A253" />
          <line x1="180" y1="135" x2="180" y2="85" stroke="#FAFAFA" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="180" y1="135" x2="216" y2="152" stroke="#FAFAFA" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="180" cy="135" r="4" fill="#C8A253" />
        </svg>
      </div>
    );
  }

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#18181B] to-[#0A0A0B] text-[#C8A253] p-6 ${className}`}
      >
        <Watch className="w-10 h-10 stroke-[1.25] mb-2 opacity-80" />
        <span className="text-xs tracking-widest uppercase text-zinc-400 text-center line-clamp-1">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
