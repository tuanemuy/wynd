import type { Category } from "@repo/core/domain/store/valueObject";
import { CATEGORY_ICON, CATEGORY_LOOK } from "@repo/core/look";
import type { ReactNode } from "react";

/**
 * Every icon of the app, as it is drawn in the design. An icon is decoration:
 * the control or the text beside it carries the name.
 */
export type IconProps = Readonly<{ size?: number; className?: string }>;
export type Icon = (props: IconProps) => ReactNode;

/** `box` is the side of the square that the shape is given in, and its size. */
const drawIcon =
  (
    { box, stroke }: Readonly<{ box: number; stroke: number }>,
    shape: ReactNode,
  ): Icon =>
  ({ size = box, className = "" }) => (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${box} ${box}`}
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      {shape}
    </svg>
  );

const drawCategoryIcon = (category: Category): Icon =>
  drawIcon(
    CATEGORY_ICON,
    CATEGORY_LOOK[category].shape.map(({ d, strokeWidth }) => (
      <path key={d} d={d} {...(strokeWidth ? { strokeWidth } : {})} />
    )),
  );

export const MapIcon = drawIcon(
  { box: 18, stroke: 1.125 },
  <path d="M12 4.5L6 2.25L1.5 4.5V15.75L6 13.5M6 2.25V13.5M6 13.5L12 15.75L16.5 13.5V2.25L12 4.5M12 4.5V15.75" />,
);
export const ListIcon = drawIcon(
  { box: 18, stroke: 1.725 },
  <path d="M6 3.75H15.75M6 9H15.75M6 14.25H15.75M2.25 3.75H2.4M2.25 9H2.4M2.25 14.25H2.4" />,
);
export const SaveIcon = drawIcon(
  { box: 23.915, stroke: 1.843 },
  <path d="M4.982 4.982C4.982 4.454 5.192 3.947 5.566 3.573C5.94 3.199 6.447 2.989 6.975 2.989H16.94C17.468 2.989 17.975 3.199 18.349 3.573C18.723 3.947 18.933 4.454 18.933 4.982V20.926L11.957 16.94L4.982 20.926V4.982Z" />,
);
export const PlusIcon = drawIcon(
  { box: 23.915, stroke: 1.843 },
  <path d="M4.982 11.957H18.933M11.958 4.982V18.933" />,
);
export const AccountIcon = drawIcon(
  { box: 23.915, stroke: 1.843 },
  <path d="M16.143 7.473C16.143 9.785 14.269 11.659 11.957 11.659C9.646 11.659 7.772 9.785 7.772 7.473C7.772 5.162 9.646 3.288 11.957 3.288C14.269 3.288 16.143 5.162 16.143 7.473Z M3.986 20.926C3.986 19.076 4.826 17.302 6.321 15.993C7.816 14.685 9.843 13.95 11.957 13.95C14.072 13.95 16.099 14.685 17.594 15.993C19.089 17.302 19.929 19.076 19.929 20.926" />,
);
export const SaveCountIcon = drawIcon(
  { box: 16, stroke: 1.233 },
  <path d="M3.333 3.333C3.333 2.98 3.474 2.641 3.724 2.391C3.974 2.14 4.313 2 4.667 2H11.333C11.687 2 12.026 2.14 12.276 2.391C12.526 2.641 12.667 2.98 12.667 3.333V14L8 11.333L3.333 14V3.333Z" />,
);
export const VisitCountIcon = drawIcon(
  { box: 16, stroke: 1.233 },
  <path d="M14 8C14 11.314 11.314 14 8 14C4.686 14 2 11.314 2 8C2 4.686 4.686 2 8 2C11.314 2 14 4.686 14 8Z M5.333 8L7.067 9.733L10.8 6" />,
);
export const CheckInIcon = drawIcon(
  { box: 18.396, stroke: 1.6 },
  <path d="M2.298 9.598L6.537 13.798L16.098 4.598" />,
);
export const CheckIcon = drawIcon(
  { box: 11.16, stroke: 0.698 },
  <path d="M2.325 5.58L4.325 7.533L8.835 3.255" />,
);
export const ChevronIcon = drawIcon(
  { box: 18.396, stroke: 1.15 },
  <path d="M6.899 3.833L12.264 9.198L6.899 14.564" />,
);
export const BackIcon = drawIcon(
  { box: 22.075, stroke: 1.38 },
  <path d="M13.797 3.679L6.439 11.038L13.797 18.396" />,
);
export const DotsIcon = drawIcon(
  { box: 22.075, stroke: 1.38 },
  <path d="M3.679 11.038H4.599M10.118 11.038H11.038M16.557 11.038H17.476" />,
);
export const ShareIcon = drawIcon(
  { box: 20, stroke: 1.542 },
  <path d="M6.667 7.5H4.167C3.946 7.5 3.734 7.588 3.577 7.744C3.421 7.9 3.333 8.112 3.333 8.333V16.667C3.333 16.888 3.421 17.1 3.577 17.256C3.734 17.412 3.946 17.5 4.167 17.5H15.833C16.054 17.5 16.266 17.412 16.423 17.256C16.579 17.1 16.667 16.888 16.667 16.667V8.333C16.667 8.112 16.579 7.9 16.423 7.744C16.266 7.588 16.054 7.5 15.833 7.5H13.333M10 12.5V1.667M13.333 5L10 1.667L6.667 5" />,
);
export const CloseIcon = drawIcon(
  { box: 20, stroke: 1.542 },
  <path d="M5 5L15 15M5 15L15 5" />,
);
export const SearchIcon = drawIcon(
  { box: 22, stroke: 1.375 },
  <path d="M16.683 16.959L20.075 20.167M18.333 10.084C18.333 12.272 17.464 14.37 15.917 15.917C14.37 17.464 12.271 18.334 10.083 18.334C7.895 18.334 5.797 17.464 4.25 15.917C2.703 14.37 1.833 12.272 1.833 10.084C1.833 7.896 2.703 5.797 4.25 4.25C5.797 2.703 7.895 1.834 10.083 1.834C12.271 1.834 14.37 2.703 15.917 4.25C17.464 5.797 18.333 7.896 18.333 10.084Z" />,
);
export const FilterIcon = drawIcon(
  { box: 20, stroke: 1.25 },
  <path d="M1.667 5.833H5.833M11.667 5.833H18.333M1.667 14.167H10M15.833 14.167H18.333M11.25 5.833C11.25 6.216 11.175 6.596 11.028 6.949C10.881 7.303 10.667 7.625 10.396 7.896C10.125 8.166 9.803 8.381 9.45 8.528C9.096 8.674 8.716 8.75 8.333 8.75C7.95 8.75 7.571 8.674 7.217 8.528C6.863 8.381 6.542 8.166 6.271 7.896C6 7.625 5.785 7.303 5.639 6.949C5.492 6.596 5.417 6.216 5.417 5.833C5.417 5.45 5.492 5.071 5.639 4.717C5.785 4.363 6 4.042 6.271 3.771C6.542 3.5 6.863 3.285 7.217 3.139C7.571 2.992 7.95 2.917 8.333 2.917C8.716 2.917 9.096 2.992 9.45 3.139C9.803 3.285 10.125 3.5 10.396 3.771C10.667 4.042 10.881 4.363 11.028 4.717C11.175 5.071 11.25 5.45 11.25 5.833ZM15.417 14.167C15.417 14.94 15.109 15.682 14.562 16.229C14.015 16.776 13.274 17.083 12.5 17.083C11.726 17.083 10.985 16.776 10.438 16.229C9.891 15.682 9.583 14.94 9.583 14.167C9.583 13.393 9.891 12.651 10.438 12.104C10.985 11.557 11.726 11.25 12.5 11.25C13.274 11.25 14.015 11.557 14.562 12.104C15.109 12.651 15.417 13.393 15.417 14.167Z" />,
);
export const LocateIcon = drawIcon(
  { box: 22, stroke: 1.696 },
  <>
    <path d="M18.058 11C18.058 14.898 14.898 18.058 11 18.058C7.102 18.058 3.942 14.898 3.942 11C3.942 7.102 7.102 3.942 11 3.942C14.898 3.942 18.058 7.102 18.058 11Z" />
    <path
      d="M11 13.658C12.468 13.658 13.658 12.468 13.658 11C13.658 9.532 12.468 8.342 11 8.342C9.532 8.342 8.342 9.532 8.342 11C8.342 12.468 9.532 13.658 11 13.658Z"
      fill="currentColor"
      stroke="none"
    />
    <path d="M11 1.833V3.667M20.167 11H18.333M11 20.167V18.333M1.833 11H3.667" />
  </>,
);
export const EditIcon = drawIcon(
  { box: 20, stroke: 1.65 },
  <path d="M9.381 2.633H3.752C2.251 2.633 1.5 3.389 1.5 4.9V16.233C1.5 17.744 2.251 18.5 3.752 18.5H15.01C16.511 18.5 17.262 17.744 17.262 16.233V10.567M13.997 3.313L16.699 6.033M7.129 12.833L8.03 9.32L15.123 2.18C16.023 1.273 16.924 1.273 17.825 2.18C18.725 3.087 18.725 3.993 17.825 4.9L10.732 12.04L7.129 12.833Z" />,
);
export const ClockIcon = drawIcon(
  { box: 17, stroke: 1.063 },
  <path d="M8.5 3.542V8.5L12.041 10.625" />,
);
export const LocationIcon = drawIcon(
  { box: 20, stroke: 1.542 },
  <path d="M16.667 8.333C16.667 12.5 10 18.333 10 18.333C10 18.333 3.333 12.5 3.333 8.333C3.333 6.565 4.036 4.87 5.286 3.619C6.536 2.369 8.232 1.667 10 1.667C11.768 1.667 13.464 2.369 14.714 3.619C15.964 4.87 16.667 6.565 16.667 8.333Z M12.167 8.333C12.167 9.53 11.197 10.5 10 10.5C8.803 10.5 7.833 9.53 7.833 8.333C7.833 7.137 8.803 6.167 10 6.167C11.197 6.167 12.167 7.137 12.167 8.333Z" />,
);
export const GlobeIcon = drawIcon(
  { box: 21, stroke: 1.619 },
  <path d="M18.813 10.5C18.813 15.091 15.091 18.813 10.5 18.813C5.909 18.813 2.188 15.091 2.188 10.5C2.188 5.909 5.909 2.188 10.5 2.188C15.091 2.188 18.813 5.909 18.813 10.5Z M14 10.5C14 15.091 12.433 18.813 10.5 18.813C8.567 18.813 7 15.091 7 10.5C7 5.909 8.567 2.188 10.5 2.188C12.433 2.188 14 5.909 14 10.5Z M2.188 10.5H18.813" />,
);
export const GoogleMapsIcon = drawIcon(
  { box: 24.528, stroke: 1.533 },
  <path d="M16.352 6.132L8.176 3.066L2.044 6.132V21.462L8.176 18.396M8.176 3.066V18.396M8.176 18.396L16.352 21.462L22.484 18.396V3.066L16.352 6.132M16.352 6.132V21.462" />,
);
export const SettingsIcon = drawIcon(
  { box: 19.622, stroke: 1.226 },
  <path d="M2.453 5.723H6.541M6.541 5.723C6.541 6.045 6.605 6.364 6.728 6.662C6.851 6.959 7.032 7.23 7.26 7.458C7.487 7.685 7.758 7.866 8.055 7.989C8.353 8.113 8.672 8.176 8.994 8.176C9.316 8.176 9.635 8.113 9.933 7.989C10.23 7.866 10.501 7.685 10.728 7.458C10.956 7.23 11.137 6.959 11.26 6.662C11.383 6.364 11.447 6.045 11.447 5.723M6.541 5.723C6.541 5.401 6.605 5.082 6.728 4.785C6.851 4.487 7.032 4.217 7.26 3.989C7.487 3.761 7.758 3.58 8.055 3.457C8.353 3.334 8.672 3.27 8.994 3.27C9.316 3.27 9.635 3.334 9.933 3.457C10.23 3.58 10.501 3.761 10.728 3.989C10.956 4.217 11.137 4.487 11.26 4.785C11.383 5.082 11.447 5.401 11.447 5.723M11.447 5.723H17.17M2.453 13.899H10.629M10.629 13.899C10.629 14.55 10.888 15.174 11.348 15.634C11.808 16.094 12.431 16.352 13.082 16.352C13.733 16.352 14.357 16.094 14.816 15.634C15.277 15.174 15.535 14.55 15.535 13.899M10.629 13.899C10.629 13.249 10.888 12.625 11.348 12.165C11.808 11.705 12.431 11.447 13.082 11.447C13.733 11.447 14.357 11.705 14.816 12.165C15.277 12.625 15.535 13.249 15.535 13.899M15.535 13.899H17.17" />,
);
export const PersonIcon = drawIcon(
  { box: 19.622, stroke: 1.226 },
  <path d="M3.271 17.17V15.534C3.271 10.629 16.352 10.629 16.352 15.534V17.17M13.082 5.723C13.082 6.59 12.737 7.422 12.124 8.036C11.511 8.649 10.679 8.994 9.811 8.994C8.944 8.994 8.112 8.649 7.499 8.036C6.886 7.422 6.541 6.59 6.541 5.723C6.541 4.856 6.886 4.024 7.499 3.411C8.112 2.797 8.944 2.453 9.811 2.453C10.679 2.453 11.511 2.797 12.124 3.411C12.737 4.024 13.082 4.856 13.082 5.723Z" />,
);
export const ContactIcon = drawIcon(
  { box: 24.528, stroke: 1.533 },
  <path d="M3.066 4.088H21.462V17.374H9.198L3.066 22.484V4.088Z" />,
);
export const ShieldIcon = drawIcon(
  { box: 19.622, stroke: 1.226 },
  <path d="M6.541 9.811L8.994 12.264L13.082 7.359M9.812 1.635L2.453 4.906V9.811C2.453 13.899 5.724 15.535 9.812 17.988C13.9 15.535 17.17 13.899 17.17 9.811V4.906L9.812 1.635Z" />,
);
export const FoodIcon = drawCategoryIcon("food");
export const CafeIcon = drawCategoryIcon("cafe");
export const BarIcon = drawCategoryIcon("bar");
export const ShoppingIcon = drawCategoryIcon("shopping");
export const BeautyIcon = drawCategoryIcon("beauty");
export const ExperienceIcon = drawCategoryIcon("experience");
export const StayIcon = drawCategoryIcon("stay");
export const ShopIcon = drawCategoryIcon("other");

/** The entry of the navigation for the screen that is shown. */
export const MapCurrentIcon = drawIcon(
  { box: 23.915, stroke: 1.395 },
  <>
    <path
      d="M1.993 5.979L8.968 2.989L14.947 5.979L21.922 2.989V17.936L14.947 20.926L8.968 17.936L1.993 20.926V5.979Z"
      fill="currentColor"
    />
    <path
      d="M8.968 2.989V17.936M14.947 5.979V20.926"
      className="stroke-dock"
      strokeWidth={1.345}
      strokeLinecap="butt"
    />
  </>,
);
export const SaveFilledIcon = drawIcon(
  { box: 23.915, stroke: 1.843 },
  <path
    d="M4.982 4.982C4.982 4.454 5.192 3.947 5.566 3.573C5.94 3.199 6.447 2.989 6.975 2.989H16.94C17.468 2.989 17.975 3.199 18.349 3.573C18.723 3.947 18.933 4.454 18.933 4.982V20.926L11.957 16.94L4.982 20.926V4.982Z"
    fill="currentColor"
  />,
);

/** The mark on a card. `SaveBadge` draws the tile that it stands on. */
const drawSaveMark = (fill: "currentColor" | "none"): Icon =>
  drawIcon(
    { box: 30.66, stroke: 1.15 },
    <path
      d="M9.965 8.432H20.696V22.229L15.33 18.396L9.965 22.229V8.432Z"
      fill={fill}
    />,
  );
export const SavedMarkIcon = drawSaveMark("currentColor");
export const UnsavedMarkIcon = drawSaveMark("none");

/** The check-in of a saved store. */
export const CheckInMarkIcon = drawIcon(
  { box: 21.096, stroke: 1.6 },
  <>
    <circle cx="10.548" cy="10.548" r="9.873" strokeWidth={1.35} />
    <path d="M3.648 10.948L7.887 15.148L17.448 5.948" />
  </>,
);

/** What goes on in the background. The design has none for it. */
export const SpinnerIcon = drawIcon(
  { box: 24, stroke: 1.7 },
  <path d="M12 2.5a9.5 9.5 0 1 1-9.5 9.5" />,
);

/** The mark of the "公式確認済み" label. It keeps its own colors. */
export function VerifiedIcon({ size = 17.17, className = "" }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 17.17 17.17"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
    >
      <circle cx="8.585" cy="8.585" r="8.585" className="fill-done" />
      <path
        transform="translate(3 3)"
        d="M2.325 5.58L4.325 7.533L8.835 3.255"
        fill="none"
        className="stroke-ink"
        strokeWidth="0.698"
        strokeLinecap="round"
        strokeLinejoin="round"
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
    <rect width="36" height="36" rx="11" fill="#0a0909" />
    <path
      d="M19.712 16.586L26.413 8.797H24.825L19.007 15.56L14.36 8.797H9L16.027 19.024L9 27.192H10.588L16.732 20.05L21.64 27.192H27L19.712 16.586H19.712ZM17.538 19.114L16.826 18.096L11.16 9.992H13.599L18.171 16.532L18.883 17.551L24.826 26.051H22.387L17.538 19.115V19.114Z"
      fill="#ffffff"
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
