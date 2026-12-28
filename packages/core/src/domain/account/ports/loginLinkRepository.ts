import type { NotFound } from "@repo/core/domain/shared/errors";
import type { Result } from "@repo/core/lib/result";
import type { LoginLink, UsedLoginLink } from "../entity";
import type { TokenHash } from "../valueObject";

export type AlreadyUsed = Readonly<{ kind: "AlreadyUsed" }>;

export interface LoginLinkRepository {
  insert(link: LoginLink): Promise<void>;
  find(tokenHash: TokenHash): Promise<LoginLink | null>;
  /** Succeeds once per link, however many calls race. */
  markUsed(link: UsedLoginLink): Promise<Result<void, AlreadyUsed | NotFound>>;
}
