import { env } from "cloudflare:test";
import { StoreLink } from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";
import { createContainer } from "../di/serverCloudflare";
import type { ServerEnv } from "../di/serverEnv";

const DEPLOYED = {
  ...env,
  APP_URL: "https://wynd.example",
  MAILER: "cloudflare",
  MAIL_FROM: "noreply@wynd.example",
  OWNER_IDENTITY_PROVIDER: "none",
};
/** Everything but what the test is about. */
const WITHOUT_PROFILES = { ...DEPLOYED, LINK_PROFILE_SOURCE: "none" };

describe("the settings", () => {
  const start = (settings: Partial<Record<keyof ServerEnv, unknown>>) => () =>
    createContainer({ ...WITHOUT_PROFILES, ...settings } as ServerEnv);

  it.each([
    "DB",
    "IMAGES",
    "MAP",
    "ASSETS",
    "GUEST_LIMITER",
    "INTAKE_LIMITER",
    "LOGIN_LIMITER",
    "LOGIN_EMAIL_LIMITER",
    "REPORT_LIMITER",
    "APP_URL",
    "MAILER",
    "LINK_PROFILE_SOURCE",
    "OWNER_IDENTITY_PROVIDER",
  ] as const)("do not let it start without %s", (name) => {
    expect(start({ [name]: undefined })).toThrow(`${name} is not set`);
  });

  it.each([
    ["wynd.example", "is not an origin"],
    ["https://wynd.example/", "is not an origin"],
    ["http://wynd.example", "is not https"],
  ])("do not let it start at the URL %s", (APP_URL, message) => {
    expect(start({ APP_URL })).toThrow(message);
  });

  it("are named together when several are wrong, without the secrets", () => {
    const wrong = start({
      MAP: undefined,
      MAILER: "sample",
      OWNER_IDENTITY_PROVIDER: "instagram",
      META_APP_ID: "123",
      META_APP_SECRET: "hidden",
    });
    expect(wrong).toThrow(
      /MAP is not set; .*MAILER "sample" is only for local use; .*META_LOGIN_CONFIG_ID is not set/,
    );
    expect(wrong).not.toThrow("hidden");
  });
});

describe("the source of the profiles", () => {
  it("does not start with made-up accounts once deployed", () => {
    expect(() =>
      createContainer({ ...DEPLOYED, LINK_PROFILE_SOURCE: "sample" }),
    ).toThrow("only for local use");
  });

  it.each([
    [{ INSTAGRAM_ACCESS_TOKEN: "secret" }, "INSTAGRAM_USER_ID is not set"],
    [{ INSTAGRAM_USER_ID: "1" }, "INSTAGRAM_ACCESS_TOKEN is not set"],
    [
      { INSTAGRAM_USER_ID: "1", INSTAGRAM_ACCESS_TOKEN: "" },
      "INSTAGRAM_ACCESS_TOKEN is not set",
    ],
  ])("does not start without the credentials of Instagram (%o)", (secrets, message) => {
    expect(() =>
      createContainer({
        ...DEPLOYED,
        LINK_PROFILE_SOURCE: "instagram",
        ...secrets,
      }),
    ).toThrow(message);
  });

  it("does not start with a source that does not exist", () => {
    expect(() =>
      createContainer({ ...DEPLOYED, LINK_PROFILE_SOURCE: "" }),
    ).toThrow("LINK_PROFILE_SOURCE");
  });

  it("starts with the credentials", async () => {
    const { profiles } = createContainer({
      ...DEPLOYED,
      LINK_PROFILE_SOURCE: "instagram",
      INSTAGRAM_USER_ID: "1",
      INSTAGRAM_ACCESS_TOKEN: "secret",
    });
    const site = StoreLink.parse("https://a.example");
    if (!site.ok) throw new Error("invalid");
    expect(await profiles.fetch(site.value)).toEqual({ ok: true, value: null });
  });

  it("starts without a source, for saves that an admin completes", async () => {
    const { profiles } = createContainer(WITHOUT_PROFILES);
    const account = StoreLink.parse("https://instagram.com/cafe_a");
    if (!account.ok) throw new Error("invalid");
    expect(await profiles.fetch(account.value)).toEqual({
      ok: false,
      error: { kind: "SourceUnavailable" },
    });
  });
});

describe("the mailer", () => {
  it("does not keep the mails to itself once deployed", () => {
    expect(() =>
      createContainer({ ...WITHOUT_PROFILES, MAILER: "sample" }),
    ).toThrow("only for local use");
  });

  it.each([
    "MAIL_FROM",
    "EMAIL",
  ])("does not start without %s, which it sends with", (missing) => {
    const settings = { ...WITHOUT_PROFILES, [missing]: undefined } as ServerEnv;
    expect(() => createContainer(settings)).toThrow(
      `${missing} is not set, which MAILER "cloudflare" needs`,
    );
  });

  it("does not start with a mailer that does not exist", () => {
    expect(() => createContainer({ ...WITHOUT_PROFILES, MAILER: "" })).toThrow(
      "MAILER",
    );
  });

  it("lets no one read the mails once deployed", () => {
    expect(createContainer(WITHOUT_PROFILES).mailbox).toBeNull();
    expect(createContainer(env).mailbox).not.toBeNull();
  });
});

describe("the sign-in of owners", () => {
  const CALLBACK = "https://wynd.example/owner/callback";
  const APP = {
    META_APP_ID: "123",
    META_APP_SECRET: "secret",
    META_LOGIN_CONFIG_ID: "456",
  };
  const startWith = (settings: Partial<ServerEnv>) =>
    createContainer({ ...WITHOUT_PROFILES, ...settings } as ServerEnv);

  it("does not let anyone make up an account once deployed", () => {
    expect(() => startWith({ OWNER_IDENTITY_PROVIDER: "sample" })).toThrow(
      "only for local use",
    );
    expect(startWith({}).sampleSignIn).toBeNull();
  });

  it.each(Object.keys(APP))("does not start without %s", (missing) => {
    expect(() =>
      startWith({
        OWNER_IDENTITY_PROVIDER: "instagram",
        ...APP,
        [missing]: "",
      }),
    ).toThrow(`${missing} is not set`);
  });

  it("does not start with a service that does not exist", () => {
    expect(() => startWith({ OWNER_IDENTITY_PROVIDER: "" })).toThrow(
      "OWNER_IDENTITY_PROVIDER",
    );
  });

  it("comes back to the app at its own URL", () => {
    const { ownerIdentities, sampleSignIn } = startWith({
      OWNER_IDENTITY_PROVIDER: "instagram",
      ...APP,
    });
    const url = new URL(ownerIdentities.authorizationUrl("instagram", "s"));
    expect(url.searchParams.get("redirect_uri")).toBe(CALLBACK);
    expect(url.searchParams.get("client_id")).toBe("123");
    expect(url.searchParams.get("config_id")).toBe("456");
    expect(sampleSignIn).toBeNull();
  });

  it("starts without a service, which then is out of reach", async () => {
    const { ownerIdentities } = startWith({});
    const url = ownerIdentities.authorizationUrl("instagram", "s 1");
    expect(url).toBe(`${CALLBACK}?error=unavailable&state=s+1`);
    expect(
      await ownerIdentities.exchange("instagram", {
        kind: "error",
        error: "unavailable",
      }),
    ).toEqual({ ok: false, error: { kind: "ProviderUnavailable" } });
  });
});
