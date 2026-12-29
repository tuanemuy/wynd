import {
  type LinkExpired,
  type LinkUsed,
  LoginLink,
  User,
  UserSession,
} from "@repo/core/domain/account/entity";
import {
  type LoginDecision,
  LoginResolution,
} from "@repo/core/domain/account/loginResolution";
import type { AccountTx } from "@repo/core/domain/account/transaction";
import { UserId } from "@repo/core/domain/shared/id";
import type { Result } from "@repo/core/lib/result";
import { type ConflictResult, runUnitOfWork } from "../runUnitOfWork";
import type { ServiceArgs } from "../types";
import type { Viewer } from "./resolveViewer";

export type CompleteLoginResult =
  /** The device keeps `token`. It can't be read again. */
  | Readonly<{ kind: "LoggedIn"; token: string; createdAccount: boolean }>
  | LinkExpired
  | LinkUsed
  | Readonly<{ kind: "LinkNotFound" }>
  | ConflictResult;

/** The users were read in the same scope, so nothing can be in the way. */
function expectOk(result: Result<void, Readonly<{ kind: string }>>): void {
  if (!result.ok) throw new Error(`The account: ${result.error.kind}`);
}

/**
 * Uses a login link. The device is logged in to the account of its email, which
 * takes over what a guest saved on the device.
 */
export async function completeLogin({
  container: { unitsOfWork, clock, idGenerator, tokenGenerator },
  input: { linkToken, viewer, sessionToken },
}: ServiceArgs<{
  linkToken: string;
  viewer: Viewer;
  /** That of the current user of the device. */
  sessionToken: string | null;
}>): Promise<CompleteLoginResult> {
  const now = clock.now();
  const newId = UserId.create(idGenerator.newId());
  const { token, hash } = tokenGenerator.generate();
  const linkHash = tokenGenerator.hash(linkToken);

  return runUnitOfWork<AccountTx, CompleteLoginResult>(
    unitsOfWork.account,
    async ({ users, sessions, loginLinks, attachments }, rollBack) => {
      const link = await loginLinks.find(linkHash);
      if (!link) return { kind: "LinkNotFound" };
      const usedLink = LoginLink.use(link, now);
      if (!usedLink.ok) return usedLink.error;
      const marked = await loginLinks.markUsed(usedLink.value);
      if (!marked.ok) {
        return rollBack({
          kind:
            marked.error.kind === "AlreadyUsed" ? "LinkUsed" : "LinkNotFound",
        });
      }

      const enter = async (decision: LoginDecision): Promise<UserId> => {
        switch (decision.kind) {
          case "promoteGuest": {
            const promoted = User.promote(decision.guest, link.email);
            if (!promoted.ok) throw new Error(promoted.error.kind);
            expectOk(await users.update(promoted.value));
            return promoted.value.id;
          }
          case "createMember":
            expectOk(
              await users.insert(User.createMember(newId, link.email, now)),
            );
            return newId;
          case "mergeGuest": {
            const { guest, account } = decision;
            await attachments.moveTo(guest.id, account.id);
            await sessions.deleteByUser(guest.id);
            await users.delete(guest.id);
            return account.id;
          }
          case "switch":
            return decision.account.id;
        }
      };

      const decision = LoginResolution.decide(
        await users.findByEmail(link.email),
        viewer.kind === "visitor" ? null : await users.findById(viewer.userId),
      );
      const userId = await enter(decision);
      if (sessionToken !== null) {
        await sessions.delete(tokenGenerator.hash(sessionToken));
      }
      await sessions.insert(UserSession.issue(hash, userId, now));
      return {
        kind: "LoggedIn",
        token,
        createdAccount:
          decision.kind === "promoteGuest" || decision.kind === "createMember",
      };
    },
  );
}
