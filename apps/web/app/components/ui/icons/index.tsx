import type { ReactNode } from "react";

/**
 * Every icon of the app, drawn after the frames of the design. An icon is
 * decoration: the control or the text beside it carries the name.
 */
export type IconProps = Readonly<{ size?: number; className?: string }>;
export type Icon = (props: IconProps) => ReactNode;

const STROKE_WIDTH = 1.7;

const drawIcon =
  (shape: ReactNode, defaultSize: number): Icon =>
  ({ size = defaultSize, className = "" }) => (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={STROKE_WIDTH}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      {shape}
    </svg>
  );

export const MapIcon = drawIcon(
  <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20ZM9 4v13.5M15 6.5V20" />,
  24,
);
export const MapFilledIcon = drawIcon(
  <g fill="currentColor" stroke="none">
    <path d="M2 6 8.3 3.4v14L2 20ZM9.7 3.4 14.3 5.3v15l-4.6-1.9ZM15.7 6 22 3.4V17.4L15.7 20Z" />
  </g>,
  24,
);
export const ListIcon = drawIcon(
  <path d="M9 5.5h12M9 12h12M9 18.5h12M3.5 5.5h.8M3.5 12h.8M3.5 18.5h.8" />,
  16,
);
export const BookmarkIcon = drawIcon(<path d="M5 3h14v18l-7-4.5L5 21Z" />, 16);
export const BookmarkFilledIcon = drawIcon(
  <path d="M5 3h14v18l-7-4.5L5 21Z" fill="currentColor" />,
  16,
);
export const EditIcon = drawIcon(
  <path d="M11.5 4H5.5a2 2 0 0 0-2 2v12.5a2 2 0 0 0 2 2H18a2 2 0 0 0 2-2V13M9 15l.8-3.6L18.3 3a1.5 1.5 0 0 1 2.1 0l.6.6a1.5 1.5 0 0 1 0 2.1l-8.4 8.4Z" />,
  22,
);
export const LocationIcon = drawIcon(
  <>
    <path d="M12 21.5c-4-4-7-7.6-7-11.3a7 7 0 0 1 14 0c0 3.7-3 7.3-7 11.3Z" />
    <circle cx="12" cy="10" r="2.6" />
  </>,
  20,
);
export const ShareIcon = drawIcon(
  <path d="M8.5 9H5v12h14V9h-3.5M12 15V2.5M8 6l4-3.5L16 6" />,
  22,
);
export const BackIcon = drawIcon(<path d="m15 3.5-7.5 8.5L15 20.5" />, 22);
export const ChevronIcon = drawIcon(<path d="m8.5 4.5 7 7.5-7 7.5" />, 16);
export const CloseIcon = drawIcon(<path d="m5 5 14 14M19 5 5 19" />, 18);
export const CheckCircleIcon = drawIcon(
  <>
    <circle cx="12" cy="12" r="9.5" />
    <path d="m8 12.3 2.8 2.7L16 9.5" />
  </>,
  16,
);
export const SpinnerIcon = drawIcon(
  <path d="M12 2.5a9.5 9.5 0 1 1-9.5 9.5" />,
  16,
);
export const SearchIcon = drawIcon(
  <>
    <circle cx="10.8" cy="10.8" r="8" />
    <path d="m16.6 16.6 5 5" />
  </>,
  24,
);
export const FilterIcon = drawIcon(
  <>
    <path d="M2.5 7.5h11M19 7.5h2.5M2.5 16.5H6M11.5 16.5h10" />
    <circle cx="16.2" cy="7.5" r="2.7" />
    <circle cx="8.7" cy="16.5" r="2.7" />
  </>,
  22,
);
export const LocateIcon = drawIcon(
  <>
    <circle cx="12" cy="12" r="7.5" />
    <path d="M12 1.8v5M12 17.2v5M1.8 12h5M17.2 12h5" />
    <circle cx="12" cy="12" r="1.8" fill="currentColor" />
  </>,
  22,
);
export const CheckIcon = drawIcon(<path d="m5 12.5 4.8 4.7L19.5 7" />, 16);
export const GlobeIcon = drawIcon(
  <>
    <circle cx="12" cy="12" r="9.5" />
    <ellipse cx="12" cy="12" rx="4.5" ry="9.5" />
    <path d="M2.5 12h19" />
  </>,
  22,
);

export const FoodIcon = drawIcon(
  <path d="M4 2.5v5a3 3 0 0 0 6 0v-5M7 2.5v19M20 21.5v-19c-3 1.5-4.5 5-4.5 11.5H20" />,
  24,
);
export const CafeIcon = drawIcon(
  <path d="M3 9h14v5.5a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5ZM17 10.5h1.5a3 3 0 0 1 0 6h-2M6.5 3.5V5M10.5 3.5V5M14.5 3.5V5" />,
  24,
);
export const BarIcon = drawIcon(
  <path d="M7 2.5h10l1 6.5a6 6 0 0 1-12 0ZM6.5 8.5h11M12 15v6.5M8 21.5h8" />,
  24,
);
export const ShoppingIcon = drawIcon(
  <path d="M4 8h16l1.5 13h-19ZM8.5 11V6a3.5 3.5 0 0 1 7 0v5" />,
  24,
);
export const BeautyIcon = drawIcon(
  <>
    <circle cx="5.5" cy="5.5" r="3" />
    <circle cx="5.5" cy="18.5" r="3" />
    <path d="M7.8 7.7 21 21M7.8 16.3 21 3" />
  </>,
  24,
);
export const ExperienceIcon = drawIcon(
  <>
    <path d="M12 2.5a9.5 9.5 0 1 0 1.5 18.9c1.8-.4 1.7-2 1.3-3.2-.6-2 .5-3.2 2.2-3.2h1.5c2 0 3-1.3 3-3.3 0-5-4.2-9.2-9.5-9.2Z" />
    <path d="M7 14.5h.1M7 9.5h.1M11 6.5h.1M16 8h.1" strokeWidth={2.4} />
  </>,
  24,
);
export const StayIcon = drawIcon(
  <>
    <path d="M2.5 4v16M2.5 16h19M21.5 20v-9.5a3 3 0 0 0-3-3H11V16" />
    <circle cx="6.7" cy="10.7" r="2.2" />
  </>,
  24,
);
export const ShopIcon = drawIcon(
  <path d="M5 3h14l2.5 6a2.4 2.4 0 0 1-4.7.8 2.4 2.4 0 0 1-4.8 0 2.4 2.4 0 0 1-4.8 0A2.4 2.4 0 0 1 2.5 9ZM5 12.5V21h14v-8.5" />,
  24,
);

/** The mark of the "公式確認済み" label. It keeps its own colors. */
export function VerifiedIcon({ size = 17.2, className = "" }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
    >
      <circle cx="12" cy="12" r="12" className="fill-done" />
      <path
        d="m7.5 12.3 3.2 3 5.8-6.3"
        fill="none"
        className="stroke-ink"
        strokeWidth="1.5"
      />
    </svg>
  );
}

const BRAND_SIZE = 36;

const drawBrand = (shape: ReactNode): Icon =>
  function BrandIcon({ size = BRAND_SIZE, className = "" }) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 36 36"
        width={size}
        height={size}
        className={`shrink-0 ${className}`}
      >
        {shape}
      </svg>
    );
  };

const tile = (fill: string) => (
  <rect width="36" height="36" rx="8" fill={fill} />
);

export const InstagramIcon = drawBrand(
  <>
    <defs>
      <radialGradient id="instagram" cx="0.3" cy="1.05" r="1.15">
        <stop offset="0.05" stopColor="#ffd600" />
        <stop offset="0.35" stopColor="#ff6a00" />
        <stop offset="0.6" stopColor="#ff0069" />
        <stop offset="0.85" stopColor="#d300c5" />
        <stop offset="1" stopColor="#7638fa" />
      </radialGradient>
    </defs>
    {tile("url(#instagram)")}
    <g fill="none" stroke="#ffffff" strokeWidth="2.5">
      <rect x="6" y="6" width="24" height="24" rx="7" />
      <circle cx="18" cy="18" r="5.7" />
    </g>
    <circle cx="24.8" cy="11.2" r="1.6" fill="#ffffff" />
  </>,
);
export const ThreadsIcon = drawBrand(
  <>
    {tile("#000000")}
    <path
      transform="translate(8 8) scale(0.833)"
      fill="#ffffff"
      d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z"
    />
  </>,
);
export const FacebookIcon = drawBrand(
  <>
    <circle cx="18" cy="18" r="13" fill="#0866ff" />
    <path
      fill="#ffffff"
      d="M19.8 30.9V20.7h3.5l.7-4h-4.2v-1.9c0-1.7.8-2.5 2.7-2.5h1.4V8.7c-.7-.2-1.7-.3-2.7-.3-3.7 0-5.5 1.9-5.5 5.7v2.6h-3v4h3v10.2Z"
    />
  </>,
);
export const XIcon = drawBrand(
  <>
    {tile("#0a0909")}
    <path
      transform="translate(9 9) scale(0.75)"
      fill="#ffffff"
      d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"
    />
  </>,
);
export const TiktokIcon = drawBrand(
  <>
    {tile("#000000")}
    {[
      { color: "#25f4ee", shift: -0.8 },
      { color: "#fe2c55", shift: 0.8 },
      { color: "#ffffff", shift: 0 },
    ].map(({ color, shift }) => (
      <path
        key={color}
        transform={`translate(${6 + shift} ${6 + shift})`}
        fill={color}
        d="M12.5 3h3.2a4.7 4.7 0 0 0 4.3 4.3v3.2a8 8 0 0 1-4.3-1.4v6.2a5.7 5.7 0 1 1-5.7-5.7l.8.1v3.2a2.5 2.5 0 1 0 1.7 2.4Z"
      />
    ))}
  </>,
);
export const YoutubeIcon = drawBrand(
  <>
    <rect x="3" y="8" width="30" height="21" rx="6" fill="#ff0033" />
    <path d="m15 14 8.5 4.5L15 23Z" fill="#ffffff" />
  </>,
);
