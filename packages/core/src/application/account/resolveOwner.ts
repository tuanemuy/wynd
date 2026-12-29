import { OwnerSession } from "@repo/core/domain/account/entity";
import type { OwnerActor } from "@repo/core/domain/shared/actor";
import type { ServiceArgs } from "../types";

/** The store owner who is signed in on the device. */
export async function resolveOwner({
  container: { repositories, tokenGenerator, clock },
  input: { token },
}: ServiceArgs<{ token: string | null }>): Promise<OwnerActor | null> {
  if (token === null) return null;
  const session = await repositories.ownerSessions.find(
    tokenGenerator.hash(token),
  );
  return session && OwnerSession.isActive(session, clock.now())
    ? session.owner
    : null;
}
