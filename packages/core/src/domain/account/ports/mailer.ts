import type { Result } from "@repo/core/lib/result";
import type { Email } from "../valueObject";

export type MailUnavailable = Readonly<{ kind: "MailUnavailable" }>;

export interface Mailer {
  /** Mails `url`, which logs in whoever opens it. */
  sendLoginLink(
    email: Email,
    url: string,
  ): Promise<Result<void, MailUnavailable>>;
}
