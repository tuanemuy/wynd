import { z } from "zod";

/**
 * The email that the device asked a login link for. Who comes back from the
 * mail app, which can have ended this one, finds where to paste the link.
 */
const KEY = "wynd.loginRequest";
/** As long as the link works. */
const KEPT_MS = 15 * 60_000;

const requestSchema = z.object({ email: z.string(), at: z.number() });

// Storage can be turned off or full. The request is then only not remembered.

export function readLoginRequest(now = Date.now()): string | null {
  try {
    const stored = requestSchema.safeParse(
      JSON.parse(localStorage.getItem(KEY) ?? "null"),
    );
    if (!stored.success) return null;
    const { email, at } = stored.data;
    return at <= now && now < at + KEPT_MS ? email : null;
  } catch {
    return null;
  }
}

export function rememberLoginRequest(email: string, now = Date.now()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ email, at: now }));
  } catch {}
}

export function forgetLoginRequest(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
