const CALLBACK_PATH = "/owner/callback";

/** Where a social service sends a store owner back to after the sign-in. */
export const ownerCallbackUrlOf = (appUrl: string): string =>
  new URL(CALLBACK_PATH, appUrl).href;
