import { createHash, randomBytes } from "node:crypto";
import type { TokenGenerator } from "@repo/core/domain/account/ports/tokenGenerator";
import type { TokenHash } from "@repo/core/domain/account/valueObject";

// A token has 256 bits of randomness, so a fast hash without a salt is enough.
const hash = (token: string) =>
  createHash("sha256").update(token).digest("base64url") as TokenHash;

export const RandomTokenGenerator: TokenGenerator = {
  generate: () => {
    const token = randomBytes(32).toString("base64url");
    return { token, hash: hash(token) };
  },
  hash,
};
