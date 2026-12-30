declare const publicIcon: unique symbol;

/** Only `withPublicIcon` makes one of the address of an icon. */
export type PublicIconUrl = string & { readonly [publicIcon]: true };

/**
 * A store as everyone but an admin sees it. The screens take no other one, so
 * that `withPublicIcon` cannot be left out.
 */
export type WithPublicIcon<T> = T & Readonly<{ iconUrl: PublicIconUrl | null }>;

/**
 * Takes away the icon of a store that no owner verified: it comes from a profile
 * that nobody confirmed. Everything but the screens of the admins shows a store
 * through this.
 */
export const withPublicIcon = <
  T extends Readonly<{ iconUrl: string | null; verified: boolean }>,
>(
  store: T,
): WithPublicIcon<T> => ({
  ...store,
  iconUrl: store.verified ? (store.iconUrl as PublicIconUrl | null) : null,
});
