import type { UserDirectory } from "@repo/core/domain/shared/ports/userDirectory";
import type { UserRepository } from "./ports/userRepository";

export function createUserDirectory(
  users: Pick<UserRepository, "findById">,
): UserDirectory {
  return {
    exists: async (userId) => (await users.findById(userId)) !== null,
  };
}
