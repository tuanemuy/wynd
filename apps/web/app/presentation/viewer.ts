// Only for the server: import it inside a handler.
import {
  type CompleteLoginResult,
  completeLogin,
} from "@repo/core/application/account/completeLogin";
import { logout } from "@repo/core/application/account/logout";
import {
  resolveViewer,
  type Viewer,
} from "@repo/core/application/account/resolveViewer";
import {
  type StartGuestResult,
  startGuest,
} from "@repo/core/application/account/startGuest";
import type { Container } from "@repo/core/application/di/types";
import type { Email } from "@repo/core/domain/account/valueObject";
import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { UserId } from "@repo/core/domain/shared/id";
import {
  getCookie,
  getRequestHeader,
  setCookie,
} from "@tanstack/react-start/server";

/** The prefix makes browsers refuse it from another host or without HTTPS. */
const USER_COOKIE = "__Host-wynd-user";
/** The longest that browsers keep a cookie. The session has no end. */
const COOKIE_DAYS = 400;

/** For a cookie that no script reads and no other site sends along. */
export const COOKIE = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
} as const;

const readToken = () => getCookie(USER_COOKIE) || null;

const setToken = (token: string, maxAge: number) =>
  setCookie(USER_COOKIE, token, { ...COOKIE, maxAge });

const keepToken = (token: string) =>
  setToken(token, COOKIE_DAYS * 24 * 60 * 60);

/** Keeps the user of the device known for as long as the app is opened. */
export function renewUserCookie(): void {
  const token = readToken();
  if (token !== null) keepToken(token);
}

export function currentViewer(container: Container): Promise<Viewer> {
  return resolveViewer({ container, input: { token: readToken() } });
}

/** Runs `work` for the user of the device. A visitor has no records. */
export async function withUser<T>(
  container: Container,
  work: (userId: UserId) => Promise<T>,
  none: T,
): Promise<T> {
  const viewer = await currentViewer(container);
  return viewer.kind === "visitor" ? none : work(viewer.userId);
}

const addressOfDevice = () => getRequestHeader("cf-connecting-ip") ?? "unknown";

/** Counts what makes calls to other services. `false` when the address has sent too many. */
export function allowsIntake(container: Container): Promise<boolean> {
  return container.intakeLimiter.allows(addressOfDevice());
}

/** Counts a mail with a login link, by who asks for it and by who gets it. */
export async function allowsLoginMail(
  container: Container,
  email: Email,
): Promise<boolean> {
  return (
    (await container.loginLimiter.allows(addressOfDevice())) &&
    (await container.loginEmailLimiter.allows(email))
  );
}

/** Counts a report of an error. `false` when the address has sent too many. */
export function allowsReport(container: Container): Promise<boolean> {
  return container.reportLimiter.allows(addressOfDevice());
}

export type NotAdmin = Readonly<{ kind: "Forbidden" }>;

/**
 * Runs `work` for the admin of the device. Every request for the work of admins
 * goes through here, whatever the screen showed.
 */
export async function withAdmin<T>(
  container: Container,
  work: (admin: AdminActor) => Promise<T>,
): Promise<T | NotAdmin> {
  const viewer = await currentViewer(container);
  return viewer.kind === "member" && viewer.admin !== null
    ? work(viewer.admin)
    : { kind: "Forbidden" };
}

/** Logs the device in. The token of the session stays on the server's side. */
export async function signIn(
  container: Container,
  linkToken: string,
): Promise<Readonly<{ kind: CompleteLoginResult["kind"] }>> {
  const viewer = await currentViewer(container);
  const result = await completeLogin({
    container,
    input: { linkToken, viewer, sessionToken: readToken() },
  });
  if (result.kind === "LoggedIn") keepToken(result.token);
  return { kind: result.kind };
}

export async function signOut(container: Container): Promise<void> {
  const sessionToken = readToken();
  if (sessionToken !== null) {
    await logout({ container, input: { sessionToken } });
  }
  setToken("", 0);
}

/** Runs `work` for the user of the device, who starts as a guest here. */
export async function withNewUser<T>(
  container: Container,
  work: (userId: UserId) => Promise<T>,
): Promise<
  | T
  | Exclude<StartGuestResult, { kind: "Started" }>
  | Readonly<{ kind: "TooManyGuests" }>
> {
  const viewer = await currentViewer(container);
  if (viewer.kind !== "visitor") return work(viewer.userId);

  if (!(await container.guestLimiter.allows(addressOfDevice()))) {
    return { kind: "TooManyGuests" };
  }
  const started = await startGuest({ container });
  if (started.kind !== "Started") return started;
  keepToken(started.token);
  return work(started.userId);
}
