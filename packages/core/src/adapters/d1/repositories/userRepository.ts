import type { User } from "@repo/core/domain/account/entity";
import type { UserRepository } from "@repo/core/domain/account/ports/userRepository";
import { Email } from "@repo/core/domain/account/valueObject";
import { UserId } from "@repo/core/domain/shared/id";
import { err, ok } from "@repo/core/lib/result";
import { eq } from "drizzle-orm";
import { users } from "../schema";
import type { Scope } from "../scope";
import { rehydrate, valid } from "./rehydrate";

type UserRow = typeof users.$inferSelect;

function toRow(user: User): UserRow {
  return {
    id: user.id,
    email: user.kind === "member" ? user.email : null,
    role: user.kind === "member" ? user.role : null,
    createdAt: user.createdAt,
  };
}

function toUser({ id, email, role, createdAt }: UserRow): User {
  return rehydrate(`user ${id}`, () => {
    const base = { id: UserId.create(id), createdAt };
    return email === null || role === null
      ? { kind: "guest", ...base }
      : { kind: "member", ...base, email: valid(Email.parse(email)), role };
  });
}

export function createUserRepository(scope: Scope): UserRepository {
  const isStored = async (id: UserId) => {
    const row = await scope.read((db) =>
      db.select({ id: users.id }).from(users).where(eq(users.id, id)).get(),
    );
    return row !== undefined;
  };

  return {
    findById: async (id) => {
      const row = await scope.read((db) =>
        db.select().from(users).where(eq(users.id, id)).get(),
      );
      return row ? toUser(row) : null;
    },

    insert: async (user) => {
      if (await isStored(user.id)) return err({ kind: "DuplicateId" });
      if (user.kind === "member") {
        const { email } = user;
        const holder = await scope.read((db) =>
          db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.email, email))
            .get(),
        );
        if (holder) return err({ kind: "EmailConflict" });
      }
      scope.put(users, toRow(user));
      return ok();
    },

    delete: async (id) => {
      if (!(await isStored(id))) return false;
      scope.remove(users, { id });
      return true;
    },
  };
}
