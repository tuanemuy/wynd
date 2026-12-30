// Only for the server: import it inside a handler.
import {
  type RequestLoginLinkResult,
  requestLoginLink,
} from "@repo/core/application/account/requestLoginLink";
import type { Container } from "@repo/core/application/di/types";
import { Email } from "@repo/core/domain/account/valueObject";
import { allowsLoginMail, currentViewer } from "./viewer";

/** Mails a login link to the address, for whoever uses the device. */
export async function mailLoginLink(
  container: Container,
  address: string,
): Promise<RequestLoginLinkResult | Readonly<{ kind: "TooManyMails" }>> {
  const viewer = await currentViewer(container);
  const email = Email.parse(address);
  // The limits count mails, not what is refused before one is sent.
  if (
    viewer.kind !== "member" &&
    email.ok &&
    !(await allowsLoginMail(container, email.value))
  ) {
    return { kind: "TooManyMails" };
  }
  return requestLoginLink({ container, input: { viewer, email: address } });
}
