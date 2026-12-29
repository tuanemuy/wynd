/**
 * Takes away the icon of a store that no owner verified: it comes from a profile
 * that nobody confirmed. Everything but the screens of the admins shows a store
 * through this.
 */
export const withPublicIcon = <
  T extends Readonly<{ iconUrl: string | null; verified: boolean }>,
>(
  store: T,
): T => (store.verified ? store : { ...store, iconUrl: null });
