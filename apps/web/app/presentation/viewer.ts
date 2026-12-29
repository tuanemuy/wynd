// Only for the server: import it inside a handler.
import {
  resolveViewer,
  type Viewer,
} from "@repo/core/application/account/resolveViewer";
import {
  type StartGuestResult,
  startGuest,
} from "@repo/core/application/account/startGuest";
import type { Container } from "@repo/core/application/di/types";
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

const readToken = () => getCookie(USER_COOKIE) || null;

function keepToken(token: string): void {
  setCookie(USER_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_DAYS * 24 * 60 * 60,
  });
}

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

/** Counts a save by URL. `false` when the address has sent too many. */
export function allowsIntake(container: Container): Promise<boolean> {
  return container.intakeLimiter.allows(addressOfDevice());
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
