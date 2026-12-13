import type { ReactNode, SVGProps } from 'react';

type IconName =
  | 'sound'
  | 'mute'
  | 'music'
  | 'musicOff'
  | 'haptic'
  | 'undo'
  | 'rotate'
  | 'pause'
  | 'close'
  | 'share'
  | 'check'
  | 'diamond';

const PATHS: Record<IconName, ReactNode> = {
  sound: (
    <>
      <path d="M4 9.5v5h3.2L12 18V6L7.2 9.5H4Z" />
      <path d="M15.6 9a4.3 4.3 0 0 1 0 6" />
      <path d="M18.2 6.4a8 8 0 0 1 0 11.2" />
    </>
  ),
  mute: (
    <>
      <path d="M4 9.5v5h3.2L12 18V6L7.2 9.5H4Z" />
      <path d="m16 9.5 5 5M21 9.5l-5 5" />
    </>
  ),
  music: (
    <>
      <path d="M9 17.5V6l9-2v9.5" />
      <circle cx="6.5" cy="17.5" r="2.5" />
      <circle cx="15.5" cy="14.5" r="2.5" />
    </>
  ),
  musicOff: (
    <>
      <path d="M9 17.5V6l9-2v7.5" />
      <circle cx="6.5" cy="17.5" r="2.5" />
      <path d="m4 4 16 16" />
    </>
  ),
  haptic: (
    <>
      <rect x="8.5" y="5" width="7" height="14" rx="2" />
      <path d="M5 9v6M2.8 10.5v3M19 9v6M21.2 10.5v3" />
    </>
  ),
  undo: (
    <>
      <path d="M9 5 4 9.5 9 14" />
      <path d="M4 9.5h9.5a5.5 5.5 0 0 1 0 11H8" />
    </>
  ),
  rotate: (
    <>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M19.5 4.5V9H15" />
    </>
  ),
  pause: (
    <>
      <rect x="7" y="5" width="3.4" height="14" rx="1.2" />
      <rect x="13.6" y="5" width="3.4" height="14" rx="1.2" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  share: (
    <>
      <path d="M12 15.5V4" />
      <path d="M8 7.5 12 3.5l4 4" />
      <path d="M5 13v6.5h14V13" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  diamond: <path d="M12 3.5 20.5 12 12 20.5 3.5 12 12 3.5Z" />,
};

export function Icon({
  name,
  size = 18,
  ...rest
}: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}
