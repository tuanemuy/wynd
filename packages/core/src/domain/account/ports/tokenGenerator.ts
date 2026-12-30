import type { TokenHash } from "../valueObject";

export interface TokenGenerator {
  /** The token is 32 random bytes. Only the hash may be stored. */
  generate(): Readonly<{ token: string; hash: TokenHash }>;
  hash(token: string): TokenHash;
}
