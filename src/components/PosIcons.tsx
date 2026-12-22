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
      return <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />;
    case 'grid':
      return (
        <>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </>
      );
    case 'receipt':
      return (
        <>
          <path d="M4 3h16v18l-3-2-2.5 2-2.5-2-2.5 2L7 19l-3 2V3z" />
          <path d="M8 8h8M8 12h8M8 16h5" />
        </>
      );
    case 'tag':
      return (
        <>
          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
          <circle cx="7" cy="7" r="1.5" />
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
          <rect x="4" y="3" width="16" height="18" rx="2" />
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
    default:
      return <circle cx="12" cy="12" r="7" />;
  }
}
