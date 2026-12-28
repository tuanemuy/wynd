import type { UserAttachments } from "@repo/core/domain/shared/ports/userAttachments";
import type { LoginLinkRepository } from "./ports/loginLinkRepository";
import type { UserRepository } from "./ports/userRepository";

export type AccountTx = Readonly<{
  users: UserRepository;
  loginLinks: LoginLinkRepository;
  attachments: UserAttachments;
}>;
