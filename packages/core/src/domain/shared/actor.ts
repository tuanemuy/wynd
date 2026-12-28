import type { UserId } from "./id";

declare const actorBrand: unique symbol;

export type OwnerProvider = "instagram";

/** `accountId` is the id the provider never changes, unlike the handle. */
export type OwnerIdentity = Readonly<{
  provider: OwnerProvider;
  accountId: string;
}>;

/** Proof that an admin is signed in. Only the Account domain creates one. */
export type AdminActor = Readonly<{ userId: UserId }> & {
  readonly [actorBrand]: "AdminActor";
};

/**
 * Proof that a store owner is signed in with a professional account. Only the
 * Account domain creates one. `handle` is lowercase, as of the sign-in.
 */
export type OwnerActor = Readonly<{
  identity: OwnerIdentity;
  handle: string;
}> & { readonly [actorBrand]: "OwnerActor" };

export type StoreManager =
  | Readonly<{ kind: "admin"; admin: AdminActor }>
  | Readonly<{ kind: "owner"; owner: OwnerActor }>;
