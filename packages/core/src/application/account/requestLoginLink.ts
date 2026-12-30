import { LoginLink } from "@repo/core/domain/account/entity";
import type { MailUnavailable } from "@repo/core/domain/account/ports/mailer";
import {
  Email,
  type InvalidEmail,
} from "@repo/core/domain/account/valueObject";
import { loginUrlOf } from "@repo/core/lib/loginUrl";
import type { ServiceArgs } from "../types";
import type { Viewer } from "./resolveViewer";

export type RequestLoginLinkResult =
  /** Also when there is no account yet: the answer must not tell. */
  | Readonly<{ kind: "Sent" }>
  | InvalidEmail
  | Readonly<{ kind: "AlreadyMember" }>
  | MailUnavailable;

/** Mails a link that logs in whoever opens it. */
export async function requestLoginLink({
  container: { config, repositories, mailer, tokenGenerator, clock },
  input: { viewer, email: raw },
}: ServiceArgs<{
  viewer: Viewer;
  email: string;
}>): Promise<RequestLoginLinkResult> {
  if (viewer.kind === "member") return { kind: "AlreadyMember" };
  const email = Email.parse(raw);
  if (!email.ok) return email.error;

  const { token, hash } = tokenGenerator.generate();
  // Kept first, so that a link that arrives always works. One that could not be
  // sent expires.
  await repositories.loginLinks.insert(
    LoginLink.issue(hash, email.value, clock.now()),
  );
  const sent = await mailer.sendLoginLink(
    email.value,
    loginUrlOf(config.appUrl, token),
  );
  return sent.ok ? { kind: "Sent" } : sent.error;
}
