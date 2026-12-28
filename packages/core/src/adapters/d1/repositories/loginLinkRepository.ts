import type { LoginLink } from "@repo/core/domain/account/entity";
import type { LoginLinkRepository } from "@repo/core/domain/account/ports/loginLinkRepository";
import { Email, type TokenHash } from "@repo/core/domain/account/valueObject";
import { err, ok } from "@repo/core/lib/result";
import { loginLinks } from "../schema";
import type { Scope } from "../scope";
import { rehydrate, valid } from "./rehydrate";

type LoginLinkRow = typeof loginLinks.$inferSelect;

function toRow({ status, ...link }: LoginLink): LoginLinkRow {
  return { ...link, usedAt: status.kind === "used" ? status.usedAt : null };
}

function toLoginLink(row: LoginLinkRow): LoginLink {
  return rehydrate(
    "login link",
    row,
    () => {
      const { usedAt, ...link } = row;
      return {
        ...link,
        tokenHash: link.tokenHash as TokenHash,
        email: valid(Email.parse(link.email)),
        status: usedAt ? { kind: "used", usedAt } : { kind: "pending" },
      };
    },
    toRow,
  );
}

export function createLoginLinkRepository(scope: Scope): LoginLinkRepository {
  const find = async (tokenHash: TokenHash) => {
    const row = await scope.lookup(loginLinks, { tokenHash });
    return row ? toLoginLink(row) : null;
  };

  return {
    find,

    insert: async (link) => scope.put(loginLinks, toRow(link)),

    markUsed: (link) =>
      scope.inTurn(`login link ${link.tokenHash}`, async () => {
        const stored = await find(link.tokenHash);
        if (!stored) return err({ kind: "NotFound" });
        if (stored.status.kind === "used") return err({ kind: "AlreadyUsed" });
        scope.put(loginLinks, toRow(link));
        return ok();
      }),
  };
}
