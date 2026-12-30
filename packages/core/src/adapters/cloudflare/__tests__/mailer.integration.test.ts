import { env } from "cloudflare:test";
import type { SendEmail } from "@cloudflare/workers-types";
import {
  createSampleMailbox,
  REFUSED_ADDRESS,
} from "@repo/core/adapters/sample/mailer";
import { Email } from "@repo/core/domain/account/valueObject";
import { afterEach, expect, it, vi } from "vitest";
import { createCloudflareMailer } from "../mailer";
import { A, describeMailer, type Received } from "./mailerContract";

const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const SENDER = { from: "noreply@example.com", siteName: "wynd" };

afterEach(() => {
  vi.clearAllMocks();
});

type Builder = Extract<Parameters<SendEmail["send"]>[0], { subject: string }>;

/** The binding of Miniflare, which checks a message and sends nothing. */
function spiedBinding() {
  const sent: Builder[] = [];
  const binding = {
    send: async (message: Builder) => {
      const result = await env.EMAIL.send(message);
      sent.push(message);
      return result;
    },
  } as SendEmail;
  return { binding, sent };
}

/** Fails as the service does, with an error that has a code. */
const failing = (code: string): SendEmail => ({
  send: async () => {
    throw Object.assign(new Error("a@example.com was refused"), { code });
  },
});

describeMailer("Cloudflare Email Service", {
  reachable: () => {
    const { binding, sent } = spiedBinding();
    return {
      mailer: createCloudflareMailer(binding, SENDER, logger),
      received: async () => sent as unknown as readonly Received[],
    };
  },
  unreachable: () =>
    createCloudflareMailer(failing("E_INTERNAL_SERVER_ERROR"), SENDER, logger),
});

describeMailer("sample", {
  reachable: () => {
    const { mailer, mailsTo } = createSampleMailbox("wynd");
    return { mailer, received: async () => mailsTo("a@example.com") };
  },
  unreachable: () => createSampleMailbox("wynd", false).mailer,
});

it("sends from the address of the app, under its name", async () => {
  const { binding, sent } = spiedBinding();
  const mailer = createCloudflareMailer(binding, SENDER, logger);
  await mailer.sendLoginLink(A, "https://example.com/login?token=a&b=%22");
  expect(sent[0]).toMatchObject({
    from: { email: "noreply@example.com", name: "wynd" },
    subject: "wynd ログイン用のリンク",
  });
  expect(sent[0]?.text).toContain("https://example.com/login?token=a&b=%22");
  expect(sent[0]?.html).toContain(
    "https://example.com/login?token=a&#38;b=%22",
  );
});

it.each([
  "E_RATE_LIMIT_EXCEEDED",
  "E_RECIPIENT_SUPPRESSED",
])("tells the log why it failed (%s), but not for whom", async (code) => {
  const mailer = createCloudflareMailer(failing(code), SENDER, logger);
  const url = "https://example.com/login?token=secret";
  expect(await mailer.sendLoginLink(A, url)).toMatchObject({ ok: false });
  const logged = JSON.stringify(logger.error.mock.calls);
  expect(logged).toContain(code);
  expect(logged).not.toMatch(/a@example\.com|secret/);
});

it("keeps the made-up mails apart by address, newest first", async () => {
  const { mailer, mailsTo } = createSampleMailbox("wynd");
  const refused = Email.parse(REFUSED_ADDRESS);
  const other = Email.parse("b@example.com");
  if (!refused.ok || !other.ok) throw new Error("Expected emails");
  await mailer.sendLoginLink(A, "https://a.example/1");
  await mailer.sendLoginLink(other.value, "https://a.example/2");
  await mailer.sendLoginLink(A, "https://a.example/3");
  expect(
    await mailer.sendLoginLink(refused.value, "https://a.example/4"),
  ).toEqual({ ok: false, error: { kind: "MailUnavailable" } });
  expect(mailsTo(A).map(({ text }) => /\/(\d)\n/.exec(text)?.[1])).toEqual([
    "3",
    "1",
  ]);
  expect(mailsTo(REFUSED_ADDRESS)).toEqual([]);
});
