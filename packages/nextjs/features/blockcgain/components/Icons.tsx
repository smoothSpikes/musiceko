type IconProps = { className?: string };

const fill = { viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true } as const;
const stroke = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export const PlayIcon = ({ className }: IconProps) => (
  <svg {...fill} className={className}>
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
  </svg>
);

export const PauseIcon = ({ className }: IconProps) => (
  <svg {...fill} className={className}>
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);

export const NextIcon = ({ className }: IconProps) => (
  <svg {...fill} className={className}>
    <path d="M6 6.6v10.8a1 1 0 0 0 1.55.83l7.7-5.4a1 1 0 0 0 0-1.66l-7.7-5.4A1 1 0 0 0 6 6.6Z" />
    <rect x="16.5" y="5.5" width="2.5" height="13" rx="1" />
  </svg>
);

export const PrevIcon = ({ className }: IconProps) => (
  <svg {...fill} className={className}>
    <path d="M18 6.6v10.8a1 1 0 0 1-1.55.83l-7.7-5.4a1 1 0 0 1 0-1.66l7.7-5.4A1 1 0 0 1 18 6.6Z" />
    <rect x="5" y="5.5" width="2.5" height="13" rx="1" />
  </svg>
);

export const VolumeIcon = ({ className }: IconProps) => (
  <svg {...stroke} className={className}>
    <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4Z" fill="currentColor" />
    <path d="M15.5 9a4 4 0 0 1 0 6" />
    <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
  </svg>
);

export const SearchIcon = ({ className }: IconProps) => (
  <svg {...stroke} className={className}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </svg>
);

export const HeartIcon = ({ className, filled }: IconProps & { filled?: boolean }) => (
  <svg {...stroke} className={className} fill={filled ? "currentColor" : "none"}>
    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
  </svg>
);

export const CloseIcon = ({ className }: IconProps) => (
  <svg {...stroke} className={className}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const EthIcon = ({ className }: IconProps) => (
  <svg {...fill} className={className}>
    <path d="M12 2 5.5 12.2 12 16l6.5-3.8L12 2Z" opacity=".9" />
    <path d="m5.5 13.6 6.5 8.4 6.5-8.4-6.5 3.8-6.5-3.8Z" opacity=".6" />
  </svg>
);

export const LogoMark = ({ className }: IconProps) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <rect width="32" height="32" rx="9" fill="#7c5ce6" />
    <path
      d="M8 21V12m4 9V9m4 12V13m4 8V10m4 11v-6"
      stroke="#fff"
      strokeWidth="2.4"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);
