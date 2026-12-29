import { User, UserSession } from "@repo/core/domain/account/entity";
import type { AccountTx } from "@repo/core/domain/account/transaction";
import { UserId } from "@repo/core/domain/shared/id";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";

export type StartGuestResult =
  /** The device keeps `token`. It can't be read again. */
  Readonly<{ kind: "Started"; userId: UserId; token: string }> | ConflictResult;

/** Creates the user of a device that saves for the first time. */
export async function startGuest({
  container: { unitsOfWork, clock, idGenerator, tokenGenerator },
}: Pick<ServiceArgs<never>, "container">): Promise<StartGuestResult> {
  const now = clock.now();
  const userId = UserId.create(idGenerator.newId());
  const { token, hash } = tokenGenerator.generate();
  return runUnitOfWork<AccountTx, StartGuestResult>(
    unitsOfWork.account,
    async ({ users, sessions }) => {
      const inserted = await users.insert(User.createGuest(userId, now));
      if (!inserted.ok) throw new Error(`The new user: ${inserted.error.kind}`);
      await sessions.insert(UserSession.issue(hash, userId, now));
      return { kind: "Started", userId, token };
    },
  );
}
