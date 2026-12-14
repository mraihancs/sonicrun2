export function TitleEmblemSvg() {
  return (
    <svg
      viewBox="0 0 540 165"
      className="w-full max-w-[460px] h-auto drop-shadow-[0_10px_22px_rgba(4,12,26,0.65)]"
      role="img"
      aria-label="Sonic Temple Dash"
    >
      <defs>
        <linearGradient id="sonicGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="sonicBlue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="50%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </linearGradient>
      </defs>

      {/* Temple Wing Crest Backdrop */}
      <path
        d="M52 84 L12 52 L88 58 L138 22 L402 22 L452 58 L528 52 L488 84 L444 128 L96 128 Z"
        fill="#09182c"
        stroke="url(#sonicGold)"
        strokeWidth="4"
        strokeLinejoin="round"
      />

      {/* Left & Right Gold Ring Insignia */}
      <circle cx="88" cy="84" r="24" fill="none" stroke="url(#sonicGold)" strokeWidth="6" />
      <circle cx="452" cy="84" r="24" fill="none" stroke="url(#sonicGold)" strokeWidth="6" />

      {/* Main Title Typography */}
      <text
        x="270"
        y="78"
        textAnchor="middle"
        fill="url(#sonicBlue)"
        stroke="#f8fafc"
        strokeWidth="7"
        paintOrder="stroke fill"
        style={{
          fontFamily: '"Chakra Petch", sans-serif',
          fontWeight: 700,
          fontStyle: 'italic',
          fontSize: '54px',
          letterSpacing: '2px',
        }}
      >
        SONIC
      </text>

      <text
        x="270"
        y="120"
        textAnchor="middle"
        fill="url(#sonicGold)"
        stroke="#081426"
        strokeWidth="6"
        paintOrder="stroke fill"
        style={{
          fontFamily: '"Chakra Petch", sans-serif',
          fontWeight: 700,
          fontSize: '28px',
          letterSpacing: '6px',
        }}
      >
        TEMPLE DASH
      </text>
    </svg>
  );
}

export function RingIconSvg({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="#b45309" />
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="#facc15" strokeWidth="3.2" />
      <path d="M8.5 7.2 A5.5 5.5 0 0 1 15.5 7.2" fill="none" stroke="#fef9c3" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function ShieldIconSvg({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2.5 L20 6 V12 C20 16.8 16.5 20.4 12 21.8 C7.5 20.4 4 16.8 4 12 V6 Z"
        fill="#065f46"
        stroke="#34d399"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12 6.5 L15.5 11.5 L12 16.5 L8.5 11.5 Z" fill="#6ee7b7" />
    </svg>
  );
}

export function MagnetIconSvg({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M6 5 V12 A6 6 0 0 0 18 12 V5"
        fill="none"
        stroke="#38bdf8"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <rect x="4" y="3.5" width="4" height="3.5" rx="0.8" fill="#f8fafc" />
      <rect x="16" y="3.5" width="4" height="3.5" rx="0.8" fill="#f8fafc" />
    </svg>
  );
}

export function MultiplierIconSvg({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="12,2.5 14.9,8.4 21.4,9.3 16.7,13.9 17.8,20.4 12,17.3 6.2,20.4 7.3,13.9 2.6,9.3 9.1,8.4"
        fill="#f59e0b"
        stroke="#fef3c7"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
