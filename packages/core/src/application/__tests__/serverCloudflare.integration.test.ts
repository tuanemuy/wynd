import { env } from "cloudflare:test";
import { StoreLink } from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";
import { createContainer } from "../di/serverCloudflare";

const DEPLOYED = { ...env, APP_URL: "https://wynd.example" };

describe("the source of the profiles", () => {
  it("does not start with made-up accounts once deployed", () => {
    expect(() =>
      createContainer({ ...DEPLOYED, LINK_PROFILE_SOURCE: "sample" }),
    ).toThrow("only for local use");
  });

  it.each([
    {},
    { INSTAGRAM_USER_ID: "1" },
    { INSTAGRAM_ACCESS_TOKEN: "secret" },
    { INSTAGRAM_USER_ID: "1", INSTAGRAM_ACCESS_TOKEN: "" },
  ])("does not start without the credentials of Instagram (%o)", (secrets) => {
    expect(() =>
      createContainer({
        ...DEPLOYED,
        LINK_PROFILE_SOURCE: "instagram",
        ...secrets,
      }),
    ).toThrow("INSTAGRAM_USER_ID and INSTAGRAM_ACCESS_TOKEN");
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
});
