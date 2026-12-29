import type { ServiceArgs } from "../types";

/** Ends the session of the device. The records stay with the account. */
export async function logout({
  container: { repositories, tokenGenerator },
  input: { sessionToken },
}: ServiceArgs<{ sessionToken: string }>): Promise<
  Readonly<{ kind: "LoggedOut" }>
> {
  await repositories.sessions.delete(tokenGenerator.hash(sessionToken));
  return { kind: "LoggedOut" };
}
