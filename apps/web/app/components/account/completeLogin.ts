import { sendRecord } from "@/components/bookmark/sendRecord";
import { completeLoginFn } from "./action";
import { forgetLoginRequest } from "./loginRequest";

const TIMEOUT_MS = 20_000;

export type LoginOutcome =
  | "loggedIn"
  /** Expired, or used before. */
  | "invalid"
  | "unknown"
  | "failed";

/**
 * Logs the device in with the token of a link. It takes its turn among the
 * records, so that one being sent still reaches the account.
 */
export async function completeLogin(token: string): Promise<LoginOutcome> {
  const { kind } = await sendRecord(() =>
    completeLoginFn({
      data: { token },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }),
  ).catch((error: unknown) => {
    console.error(error);
    return { kind: "Failed" as const };
  });
  switch (kind) {
    case "LoggedIn":
      forgetLoginRequest();
      return "loggedIn";
    case "LinkExpired":
    case "LinkUsed":
      return "invalid";
    case "LinkNotFound":
      return "unknown";
    default:
      return "failed";
  }
}
