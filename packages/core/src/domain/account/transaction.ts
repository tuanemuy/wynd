import type { UserAttachments } from "@repo/core/domain/shared/ports/userAttachments";
import type { LoginLinkRepository } from "./ports/loginLinkRepository";
import type { UserRepository } from "./ports/userRepository";
import type { UserSessionRepository } from "./ports/userSessionRepository";

export type AccountTx = Readonly<{
  users: UserRepository;
  sessions: UserSessionRepository;
  loginLinks: LoginLinkRepository;
  attachments: UserAttachments;
}>;
