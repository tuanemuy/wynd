import type { BrowserContext } from "@playwright/test";

export const USER_COOKIE = "__Host-wynd-user";

/** The users of `seed/stores.ts`. Other tests read them: change nothing. */
export type SampleUser =
  | "sample-regular"
  | "sample-ended"
  | "sample-plain"
  | "sample-mixed";

export const enterAs = (context: BrowserContext, token: string) =>
  context.addCookies([
    {
      name: USER_COOKIE,
      value: token,
      domain: "localhost",
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

export async function tokenOf(context: BrowserContext): Promise<string | null> {
  const cookies = await context.cookies();
  return cookies.find(({ name }) => name === USER_COOKIE)?.value ?? null;
}
