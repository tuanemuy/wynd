import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SendEmail } from "@cloudflare/workers-types";
import { Email } from "@repo/core/domain/account/valueObject";
import { describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { createCloudflareMailer } from "../mailer";

const {
  CLOUDFLARE_ACCOUNT_ID: accountId = "",
  CLOUDFLARE_API_TOKEN: apiToken = "",
  MAIL_TEST_FROM: from = "",
  MAIL_TEST_TO: to = "",
} = process.env;

/** Sends real mails, through a binding that wrangler connects to the account. */
describe.runIf(accountId && apiToken && from && to)(
  "Cloudflare Email Service, live",
  () => {
    const send = async (sender: string) => {
      const configPath = join(
        mkdtempSync(join(tmpdir(), "wynd-mailer-")),
        "wrangler.json",
      );
      writeFileSync(
        configPath,
        JSON.stringify({
          name: "wynd-mailer-test",
          account_id: accountId,
          compatibility_date: "2026-01-01",
          send_email: [{ name: "EMAIL", remote: true }],
        }),
      );
      const proxy = await getPlatformProxy<{ EMAIL: SendEmail }>({
        configPath,
        persist: false,
      });
      const logged: unknown[] = [];
      const mailer = createCloudflareMailer(
        proxy.env.EMAIL,
        { from: sender, siteName: "wynd" },
        {
          info: () => {},
          warn: () => {},
          error: (_, meta) => logged.push(meta),
        },
      );
      const email = Email.parse(to);
      if (!email.ok) throw new Error("MAIL_TEST_TO is no email");
      try {
        const sent = await mailer.sendLoginLink(
          email.value,
          "https://example.com/login?token=live-test",
        );
        return { sent, logged };
      } finally {
        await proxy.dispose();
      }
    };

    it("sends a login link", async () => {
      const { sent, logged } = await send(from);
      expect(sent, JSON.stringify(logged)).toEqual({ ok: true });
    }, 60_000);

    it("tells that a sender without a set-up domain can't send", async () => {
      const { sent, logged } = await send("noreply@example.com");
      expect(sent).toEqual({
        ok: false,
        error: { kind: "MailUnavailable" },
      });
      expect(logged).toEqual([{ code: expect.stringMatching(/^E_/) }]);
    }, 60_000);
  },
);
