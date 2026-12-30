const LOGIN_PATH = "/login";
const TOKEN = "token";

/** The page that completes a login. */
export function loginUrlOf(appUrl: string, token: string): string {
  const url = new URL(LOGIN_PATH, appUrl);
  url.searchParams.set(TOKEN, token);
  return url.href;
}

const URL_IN_TEXT = /https?:\/\/[^\s<>"'、。「」（）]+/i;

/** The token of the first link of the app at `appUrl` in a pasted text. */
export function loginTokenIn(text: string, appUrl: string): string | null {
  const [found = ""] = URL_IN_TEXT.exec(text) ?? [];
  if (!URL.canParse(found)) return null;
  const url = new URL(found);
  return url.origin === new URL(appUrl).origin && url.pathname === LOGIN_PATH
    ? url.searchParams.get(TOKEN) || null
    : null;
}
