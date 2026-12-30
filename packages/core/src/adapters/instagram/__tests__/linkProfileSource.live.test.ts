import { describe, expect, it } from "vitest";
import { createInstagramLinkProfileSource } from "../linkProfileSource";
import { link } from "./linkProfileSourceContract";

const {
  INSTAGRAM_USER_ID: userId = "",
  INSTAGRAM_ACCESS_TOKEN: accessToken = "",
  INSTAGRAM_TEST_ACCOUNT: account = "",
} = process.env;

/** Whether the real API still answers as the stub does. */
describe.runIf(userId && accessToken && account)("Instagram, live", () => {
  const warnings: unknown[] = [];
  const source = createInstagramLinkProfileSource(
    { userId, accessToken },
    { info: () => {}, warn: (_, meta) => warnings.push(meta), error: () => {} },
  );

  it("reads the name, the bio and the icon of a professional account", async () => {
    const fetched = await source.fetch(
      link(`https://instagram.com/${account}`),
    );
    expect(fetched, JSON.stringify(warnings)).toEqual({
      ok: true,
      value: {
        displayName: expect.any(String),
        bio: expect.any(String),
        iconUrl: expect.stringMatching(/^https:/),
        professional: true,
      },
    });
  });

  it("finds no professional account under an unused name", async () => {
    const fetched = await source.fetch(
      link("https://instagram.com/wynd_no_such_account_0f3a"),
    );
    expect(fetched, JSON.stringify(warnings)).toMatchObject({
      ok: true,
      value: { professional: false },
    });
  });
});
