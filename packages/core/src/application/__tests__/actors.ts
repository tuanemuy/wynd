import { member } from "@repo/core/adapters/d1/__tests__/fixtures";
import { User } from "@repo/core/domain/account/entity";
import type {
  AdminActor,
  OwnerActor,
  StoreManager,
} from "@repo/core/domain/shared/actor";

function adminOf(n: number): AdminActor {
  const address = `admin${n}@example.com`;
  const admin = User.adminActor(member(n, address, { role: "admin" }));
  if (!admin) throw new Error("An admin acts as one");
  return admin;
}

/** The admins A1 and A2 of the test cases. */
export const A1 = adminOf(91);
export const A2 = adminOf(92);
export const BY_ADMIN: StoreManager = { kind: "admin", admin: A1 };

export const ownerOf = (accountId: string, handle: string) =>
  ({ identity: { provider: "instagram", accountId }, handle }) as OwnerActor;

/** The owners X and Y of the test cases. */
export const X = ownerOf("1001", "yanaka_bar");
export const Y = ownerOf("2002", "another_shop");
export const byOwner = (actor: OwnerActor): StoreManager => ({
  kind: "owner",
  owner: actor,
});
