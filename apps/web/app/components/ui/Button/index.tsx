const TONES = {
  primary: "bg-dock text-surface hover:bg-selected",
  secondary: "bg-surface hover:bg-pale",
  /** On a white card. */
  quiet: "bg-canvas hover:bg-line",
} as const;

/** The look of a full-width button, for a `<button>` or a link. */
export const buttonClass = (tone: keyof typeof TONES) =>
  `flex min-h-button w-full items-center justify-center rounded-control px-4 text-center text-body-strong active:opacity-70 ${TONES[tone]}`;
