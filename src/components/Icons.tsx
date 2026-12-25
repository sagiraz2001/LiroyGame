export interface IconProps {
  size?: number;
  color?: string;
}

function iconStyle(size: number, color?: string) {
  return {
    width: size,
    height: size,
    minWidth: size,
    minHeight: size,
    flexShrink: 0,
    display: 'inline-block',
    ...(color ? { color } : {}),
  } as const;
}

export function SoundOnIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

export function SoundOffIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
      <line x1="23" y1="9" x2="17" y2="15" />
      <line x1="17" y1="9" x2="23" y2="15" />
    </svg>
  );
}

export function MusicOnIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" fill="currentColor" />
      <circle cx="18" cy="16" r="3" fill="currentColor" />
    </svg>
  );
}

export function MusicOffIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" fill="currentColor" />
      <circle cx="18" cy="16" r="3" fill="currentColor" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  );
}

export function PauseIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="5" width="4.5" height="14" rx="1.5" />
      <rect x="13.5" y="5" width="4.5" height="14" rx="1.5" />
    </svg>
  );
}

export function PlayIcon({ size = 22, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 5.2v13.6c0 .9 1 1.4 1.7.9l10.6-6.8c.7-.4.7-1.4 0-1.8L8.7 4.3c-.7-.5-1.7 0-1.7.9z" />
    </svg>
  );
}

export function GoogleGIcon({ size = 18, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.17 3.57-8.83z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.28 14.3a7.18 7.18 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z" />
    </svg>
  );
}

export function WhatsAppIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.08c-.24.68-1.41 1.3-1.96 1.38-.5.08-1.13.11-1.83-.11-.42-.13-.96-.31-1.66-.61-2.92-1.26-4.82-4.2-4.97-4.4-.14-.2-1.18-1.57-1.18-3 0-1.43.75-2.13 1.02-2.42.27-.29.59-.36.79-.36.2 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.14.07.14.12.31.02.5-.1.19-.15.31-.29.48-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.76 1.25 1.63 2.02 1.12 1 2.07 1.31 2.36 1.46.29.15.46.12.63-.07.17-.19.73-.85.93-1.14.2-.29.39-.24.66-.14.27.1 1.71.81 2 .95.29.15.48.22.55.34.07.12.07.7-.17 1.38z" />
    </svg>
  );
}

export function RotatePhoneIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="3" width="12" height="18" rx="2.5" />
      <line x1="11" y1="18" x2="13" y2="18" />
      <path d="M20 7.5a8.5 8.5 0 0 1 1.5 4.8" />
      <polyline points="22 10 21.5 12.8 18.8 12" />
    </svg>
  );
}

export function ZoomIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
      <line x1="8" y1="11" x2="14" y2="11" />
    </svg>
  );
}

export function TrophyIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
  );
}

export function CrownIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 18h18v2H3z" />
      <path d="M4 15l-1.5-8 5 4L12 4l4.5 7 5-4L20 15z" />
    </svg>
  );
}

export function TargetIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    </svg>
  );
}

export function BagIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 7h12l1 13H5L6 7Z" />
      <path d="M9 7V5a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

export function GiftIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13" />
      <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 4.8 0 0 1 12 8a4.8 4.8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
    </svg>
  );
}

export function ChestIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9Z" />
      <path d="M3 11h18" />
      <rect x="10.5" y="9.5" width="3" height="4" rx="0.8" />
    </svg>
  );
}

export function FlameIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2c1.5 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.3-4.5 2.5-6-.2 1.8.8 3 2 3-1-2.5-.5-5 .5-7Z" />
    </svg>
  );
}

export function ShieldIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l7 3v5c0 4.8-3 8.8-7 10-4-1.2-7-5.2-7-10V6l7-3Z" />
    </svg>
  );
}

export function BoltIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2" />
    </svg>
  );
}

export function LockIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export function CheckIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export function ChartIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  );
}

export function GhostIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 10h.01" />
      <path d="M15 10h.01" />
      <path d="M12 2a8 8 0 0 0-8 8v11l3-2 2.5 2 2.5-2 2.5 2 2.5-2 3 2V10a8 8 0 0 0-8-8Z" />
    </svg>
  );
}

export function UserIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}

export function UsersIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20a6 6 0 0 1 12 0" />
      <circle cx="17" cy="9" r="2.8" />
      <path d="M16 14.5a5 5 0 0 1 5 5.5" />
    </svg>
  );
}

export function SwordsIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
      <path d="M13 19l6-6" />
      <path d="M16 16l4 4" />
      <path d="M9.5 6.5 21 18v3h-3L6.5 9.5" />
    </svg>
  );
}

export function CalendarIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

export function SparkleIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9L12 3Z" />
    </svg>
  );
}

export function CopyIcon({ size = 16, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

export function LogoutIcon({ size = 16, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export function GlobeIcon({ size = 18, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3.6 9h16.8" />
      <path d="M3.6 15h16.8" />
      <path d="M12 3a14 14 0 0 0 0 18" />
      <path d="M12 3a14 14 0 0 1 0 18" />
    </svg>
  );
}

export function MagnetIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 15V8a6 6 0 0 1 12 0v7" />
      <path d="M6 15a2 2 0 0 0 2 2h1a1 1 0 0 0 1-1v-4a1 1 0 0 0-1-1H6" />
      <path d="M18 15a2 2 0 0 1-2 2h-1a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3" />
    </svg>
  );
}

export function FishHookIcon({ size = 20, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="15" cy="5" r="2" />
      <path d="M15 7v8a4.5 4.5 0 0 1-9 0v-2l2.5 2" />
    </svg>
  );
}

export function FishIcon({ size = 18, color }: IconProps = {}) {
  return (
    <svg className="ui-icon" width={size} height={size} style={iconStyle(size, color)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6.5 12c2.5-4.5 7.5-6 12-3.5 1.5.9 2.5 2.1 3.5 3.5-1 1.4-2 2.6-3.5 3.5-4.5 2.5-9.5 1-12-3.5z" />
      <path d="M6.5 12L2 8.5v7L6.5 12z" />
      <circle cx="16.5" cy="11.2" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

