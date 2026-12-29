import type { Mailbox, SentMail } from "@repo/core/application/ports/mailbox";
import type { Mailer } from "@repo/core/domain/account/ports/mailer";
import { err, ok } from "@repo/core/lib/result";
import { loginMailOf } from "../mail/loginMail";

/** Keeps the mails instead of sending them. */
export type SampleMailbox = Mailbox & Readonly<{ mailer: Mailer }>;

/** Every mail to it fails, to see what the app says then. */
export const REFUSED_ADDRESS = "unavailable@example.com";

const MAX_KEPT = 1000;

/** Stands in for the mail service where the app runs locally, and in tests. */
export function createSampleMailbox(
  siteName: string,
  available = true,
): SampleMailbox {
  const sent: SentMail[] = [];
  return {
    mailer: {
      sendLoginLink: async (email, url) => {
        if (!available || email === REFUSED_ADDRESS) {
          return err({ kind: "MailUnavailable" });
        }
        sent.unshift({ to: email, ...loginMailOf(siteName, url) });
        sent.length = Math.min(sent.length, MAX_KEPT);
        return ok();
      },
    },
    mailsTo: (email) => sent.filter(({ to }) => to === email),
  };
}
