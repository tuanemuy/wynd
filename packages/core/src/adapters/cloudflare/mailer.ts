import type { SendEmail } from "@cloudflare/workers-types";
import type { Logger } from "@repo/core/application/ports/logger";
import type { Mailer } from "@repo/core/domain/account/ports/mailer";
import { err, ok } from "@repo/core/lib/result";
import { loginMailOf } from "../mail/loginMail";

const codeOf = (error: unknown): string => {
  const { code, name } = (error ?? {}) as { code?: unknown; name?: unknown };
  return String(code ?? name ?? "unknown");
};

/** Sends with Cloudflare Email Service, through a `send_email` binding. */
export function createCloudflareMailer(
  binding: SendEmail,
  { from, siteName }: Readonly<{ from: string; siteName: string }>,
  logger: Logger,
): Mailer {
  return {
    sendLoginLink: async (email, url) => {
      try {
        await binding.send({
          to: email,
          from: { email: from, name: siteName },
          ...loginMailOf(siteName, url),
        });
        return ok();
      } catch (error) {
        // Only the code: the message can hold the address.
        logger.error("Sending a login link failed", { code: codeOf(error) });
        return err({ kind: "MailUnavailable" });
      }
    },
  };
}
