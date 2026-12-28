import type { LoginLink } from "@repo/core/domain/account/entity";
import type { LoginLinkRepository } from "@repo/core/domain/account/ports/loginLinkRepository";
import { Email, type TokenHash } from "@repo/core/domain/account/valueObject";
import { err, ok } from "@repo/core/lib/result";
import { eq } from "drizzle-orm";
import { loginLinks } from "../schema";
import type { Scope } from "../scope";
import { rehydrate, valid } from "./rehydrate";

type LoginLinkRow = typeof loginLinks.$inferSelect;

function toRow({ status, ...link }: LoginLink): LoginLinkRow {
  return { ...link, usedAt: status.kind === "used" ? status.usedAt : null };
}

function toLoginLink({ usedAt, ...row }: LoginLinkRow): LoginLink {
  return rehydrate("login link", () => ({
    ...row,
    tokenHash: row.tokenHash as TokenHash,
    email: valid(Email.parse(row.email)),
    status: usedAt ? { kind: "used", usedAt } : { kind: "pending" },
  }));
}

export function createLoginLinkRepository(scope: Scope): LoginLinkRepository {
  const find = async (tokenHash: TokenHash) => {
    const row = await scope.read((db) =>
      db
        .select()
        .from(loginLinks)
        .where(eq(loginLinks.tokenHash, tokenHash))
        .get(),
    );
    return row ? toLoginLink(row) : null;
  };

  return {
    find,

    insert: async (link) => scope.put(loginLinks, toRow(link)),

    markUsed: async (link) => {
      const stored = await find(link.tokenHash);
      if (!stored) return err({ kind: "NotFound" });
      if (stored.status.kind === "used") return err({ kind: "AlreadyUsed" });
      scope.put(loginLinks, toRow(link));
      return ok();
    },
  };
}
