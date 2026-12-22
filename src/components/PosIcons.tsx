import React from 'react';

export const ICON_PATHS: Record<string, string> = {
  drop: 'M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z',
  grid: '__GRID__',
  receipt: '__RECEIPT__',
  tag: '__TAG__',
  box: '__BOX__',
  settings: '__SETTINGS__',
  hanger: '__HANGER__',
  needle: '__NEEDLE__',
  roll: '__ROLL__',
  steam: '__STEAM__',
  spark: '__SPARK__',
  wash: '__WASH__',
  shirt: 'M8 4l4 2 4-2 4 3-2 4-2-1v10H8V10l-2 1-2-4 4-3z',
  pant: 'M7 4h10l1.5 16H14l-2-9-2 9H5.5L7 4z',
  coat: 'M9 4l3 5 3-5 4 2 1 14h-5V11l-3 5-3-5v9H4L5 6l4-2z',
  saree: '__SAREE__',
  dress: 'M9 4h6l-1 5 4 11H6l4-11-1-5z',
  blanket: '__BLANKET__',
  bag: '__BAG__',
  shoe: '__SHOE__'
};

export function PosIcon({
  name,
  size = 22,
  color = 'currentColor',
  strokeWidth = 2
}: {
  name: string;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
      aria-hidden="true"
    >
      {renderIconContent(name)}
    </svg>
  );
}

function renderIconContent(name: string) {
  switch (name) {
    case 'drop':
      return (
        <>
          <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
          <path d="M9.5 14.5a3 3 0 0 0 3 3" opacity="0.7" />
        </>
      );
    case 'grid':
      return (
        <>
          <rect x="3" y="3" width="7" height="7" rx="1.75" />
          <rect x="14" y="3" width="7" height="7" rx="1.75" />
          <rect x="3" y="14" width="7" height="7" rx="1.75" />
          <rect x="14" y="14" width="7" height="7" rx="1.75" />
        </>
      );
    case 'receipt':
      return (
        <>
          <path d="M5 3h14v18l-2.5-1.8L14 21l-2-1.8L10 21l-2.5-1.8L5 21V3z" />
          <path d="M8.5 8h7M8.5 12h7M8.5 15.5h4.5" />
        </>
      );
    case 'tag':
      return (
        <>
          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
          <circle cx="7.2" cy="7.2" r="1.4" />
        </>
      );
    case 'box':
      return (
        <>
          <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
          <path d="M3 8l9 5 9-5M12 13v8" />
        </>
      );
    case 'settings':
      return (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </>
      );
    case 'hanger':
      return (
        <>
          <circle cx="12" cy="5.5" r="2" />
          <path d="M12 7.5L3 15a2 2 0 0 0 1.2 3.5h15.6A2 2 0 0 0 21 15l-9-7.5z" />
        </>
      );
    case 'needle':
      return (
        <>
          <path d="M19 5L5 19" />
          <path d="M15 5l4 4" />
        </>
      );
    case 'roll':
      return (
        <>
          <rect x="3" y="7" width="18" height="10" rx="4" />
          <path d="M7 11h10" />
        </>
      );
    case 'steam':
      return (
        <>
          <path d="M4 17h16l-1.5-5H5.5L4 17z" />
          <path d="M9 9V6M12 9V5M15 9V6" />
        </>
      );
    case 'spark':
      return <path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3z" />;
    case 'wash':
      return (
        <>
          <rect x="4" y="3" width="16" height="18" rx="2.5" />
          <circle cx="12" cy="13" r="4" />
          <path d="M8 7h2" />
        </>
      );
    case 'shirt':
      return <path d="M8 4l4 2 4-2 4 3-2 4-2-1v10H8V10l-2 1-2-4 4-3z" />;
    case 'pant':
      return <path d="M7 4h10l1.5 16H14l-2-9-2 9H5.5L7 4z" />;
    case 'coat':
      return <path d="M9 4l3 5 3-5 4 2 1 14h-5V11l-3 5-3-5v9H4L5 6l4-2z" />;
    case 'saree':
      return (
        <>
          <rect x="7" y="4" width="10" height="16" rx="1.5" />
          <path d="M7 9l10 3M7 14l10 3" />
        </>
      );
    case 'dress':
      return <path d="M9 4h6l-1 5 4 11H6l4-11-1-5z" />;
    case 'blanket':
      return (
        <>
          <rect x="4" y="5" width="16" height="14" rx="2" />
          <path d="M4 10h16" />
        </>
      );
    case 'bag':
      return (
        <>
          <path d="M6 7h12l1 13H5L6 7z" />
          <path d="M9 7a3 3 0 0 1 6 0" />
        </>
      );
    case 'shoe':
      return (
        <>
          <path d="M3 16h18v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2z" />
          <path d="M4 16l2-7 4 3 4-1 5 5" />
        </>
      );
    case 'search':
      return (
        <>
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.35-4.35" />
        </>
      );
    case 'users':
      return (
        <>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </>
      );
    case 'chart':
      return (
        <>
          <path d="M3 3v18h18" />
          <path d="M7 15l4-4 4 2 5-6" />
        </>
      );
    case 'printer':
      return (
        <>
          <path d="M6 9V3h12v6" />
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
          <rect x="6" y="14" width="12" height="7" rx="1" />
        </>
      );
    case 'wallet':
      return (
        <>
          <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
          <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
        </>
      );
    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      );
    case 'eye':
      return (
        <>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
          <circle cx="12" cy="12" r="3" />
        </>
      );
    case 'eyeOff':
      return (
        <>
          <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94" />
          <path d="M9.9 4.24A10.94 10.94 0 0 1 12 5c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19" />
          <path d="M1 1l22 22" />
        </>
      );
    case 'check':
      return <path d="M20 6L9 17l-5-5" />;
    case 'plus':
      return <path d="M12 5v14M5 12h14" />;
    case 'minus':
      return <path d="M5 12h14" />;
    case 'x':
      return (
        <>
          <path d="M18 6L6 18" />
          <path d="M6 6l12 12" />
        </>
      );
    case 'bolt':
      return <path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" />;
    case 'sync':
      return (
        <>
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
          <path d="M16 16h5v5" />
        </>
      );
    case 'wifiOff':
      return (
        <>
          <path d="M2 2l20 20" />
          <path d="M8.5 16.5a5 5 0 0 1 7 0" />
          <path d="M5 13a10 10 0 0 1 5.17-2.69" />
          <path d="M16.72 11.06A10 10 0 0 1 19 13" />
          <circle cx="12" cy="19" r="1" />
        </>
      );
    case 'chevronRight':
      return <path d="M9 18l6-6-6-6" />;
    case 'arrowLeft':
      return (
        <>
          <path d="M19 12H5" />
          <path d="M12 19l-7-7 7-7" />
        </>
      );
    case 'user':
      return (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20a8 8 0 0 1 16 0" />
        </>
      );
    case 'calendar':
      return (
        <>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </>
      );
    case 'phone':
      return (
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z" />
      );
    case 'sliders':
      return (
        <>
          <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3" />
          <path d="M1 14h6M9 8h6M17 16h6" />
        </>
      );
    case 'shield':
      return (
        <>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M9 12l2 2 4-4" />
        </>
      );
    case 'message':
      return (
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      );
    case 'download':
      return (
        <>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <path d="M7 10l5 5 5-5" />
          <path d="M12 15V3" />
        </>
      );
    case 'upload':
      return (
        <>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <path d="M17 8l-5-5-5 5" />
          <path d="M12 3v12" />
        </>
      );
    default:
      return <circle cx="12" cy="12" r="7" />;
  }
}
