import type { Mailer } from "@repo/core/domain/account/ports/mailer";
import { Email } from "@repo/core/domain/account/valueObject";
import { describe, expect, it } from "vitest";

export type Received = Readonly<{ to: string; text: string; html: string }>;

type Setup = Readonly<{
  reachable(): Readonly<{
    mailer: Mailer;
    received(): Promise<readonly Received[]>;
  }>;
  unreachable(): Mailer;
}>;

const parsed = Email.parse("a@example.com");
if (!parsed.ok) throw new Error("Expected an email");
export const A = parsed.value;
const LINK = "https://example.com/login?token=abc";

/** Every adapter of `Mailer` keeps this, and so does its fake. */
export function describeMailer(name: string, setup: Setup): void {
  describe(`Mailer: ${name}`, () => {
    it("TC-ports-mailer-01 sends a login link", async () => {
      const { mailer } = setup.reachable();
      expect(await mailer.sendLoginLink(A, LINK)).toEqual({ ok: true });
    });

    it("TC-ports-mailer-02 mails the link to the address, once", async () => {
      const { mailer, received } = setup.reachable();
      await mailer.sendLoginLink(A, LINK);
      const mails = await received();
      expect(mails.map(({ to }) => to)).toEqual(["a@example.com"]);
      expect(mails[0]?.text).toContain(LINK);
      expect(mails[0]?.html).toContain(LINK);
    });

    it("TC-ports-mailer-03 tells that the service can't be reached", async () => {
      expect(await setup.unreachable().sendLoginLink(A, LINK)).toEqual({
        ok: false,
        error: { kind: "MailUnavailable" },
      });
    });
  });
}
