import { env } from "cloudflare:test";
import { repositories } from "@repo/core/adapters/d1/__tests__/fixtures";
import { createContainer } from "@repo/core/application/di/serverCloudflare";
import type { ServerEnv } from "@repo/core/application/di/serverEnv";
import type { LinkKey } from "@repo/core/domain/store/valueObject";
import { beforeEach, expect, it, vi } from "vitest";
import { saveByUrl } from "../urlIntake";

const { cookies, address } = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  address: { value: "" },
}));
vi.mock("@tanstack/react-start/server", () => ({
  getCookie: (name: string) => cookies.get(name),
  setCookie: (name: string, value: string) => cookies.set(name, value),
  getRequestHeader: () => address.value,
}));

const container = createContainer(env as unknown as ServerEnv);
let device = 0;

beforeEach(() => {
  cookies.clear();
  address.value = `192.0.2.${++device}`;
});

const save = (url: string) =>
  saveByUrl(container, { url, name: null, address: null, near: null });

it("saves no more stores than an address may add", async () => {
  // The limit of `vitest.config.integration.ts`.
  expect(await save("https://a.example")).toMatchObject({ kind: "Saved" });
  expect(await save("https://b.example")).toMatchObject({ kind: "Saved" });
  expect(await save("https://c.example")).toEqual({ kind: "TooManyIntakes" });
  expect(
    await repositories.stores.findByLinkKey("website:c.example" as LinkKey),
  ).toBeNull();
});

it("counts nothing for what is no store's URL, and starts no guest", async () => {
  for (let n = 0; n < 3; n++) {
    expect(await save("喫茶ひなた")).toEqual({ kind: "InvalidUrl" });
  }
  expect(cookies.size).toBe(0);
  expect(await save("https://d.example")).toMatchObject({ kind: "Saved" });
});

it("gives the store that the user has saved already", async () => {
  await save("https://a.example");
  expect(await save("https://a.example")).toMatchObject({
    kind: "AlreadySaved",
    isPublic: false,
    store: { link: "https://a.example" },
  });
});
