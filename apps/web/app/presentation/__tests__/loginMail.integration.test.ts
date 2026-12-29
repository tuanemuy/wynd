import { env } from "cloudflare:test";
import { createContainer } from "@repo/core/application/di/serverCloudflare";
import type { ServerEnv } from "@repo/core/application/di/serverEnv";
import { beforeEach, expect, it, vi } from "vitest";
import { mailLoginLink } from "../loginMail";

const { address } = vi.hoisted(() => ({ address: { value: "" } }));
vi.mock("@tanstack/react-start/server", () => ({
  getCookie: () => undefined,
  setCookie: () => {},
  getRequestHeader: () => address.value,
}));

const container = createContainer(env as unknown as ServerEnv);
let device = 0;

beforeEach(() => {
  address.value = `203.0.113.${100 + ++device}`;
});

const ask = async (email: string) =>
  (await mailLoginLink(container, email)).kind;

it("mails no more links to one email than it may get", async () => {
  // The limits of `vitest.config.integration.ts`.
  expect(await ask("limited@example.com")).toBe("Sent");
  expect(await ask("LIMITED@example.com")).toBe("Sent");
  expect(await ask("limited@example.com")).toBe("TooManyMails");
});

it("counts nothing for what is no email", async () => {
  for (let n = 0; n < 4; n++) expect(await ask("aoi@")).toBe("InvalidEmail");
  for (let n = 0; n < 3; n++) {
    expect(await ask(`device${n}@example.com`)).toBe("Sent");
  }
  expect(await ask("device3@example.com")).toBe("TooManyMails");
});
