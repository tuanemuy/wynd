// Only for the server: import it inside a handler.
import { beginOwnerSignIn } from "@repo/core/application/account/beginOwnerSignIn";
import { resolveOwner } from "@repo/core/application/account/resolveOwner";
import { signInOwner } from "@repo/core/application/account/signInOwner";
import type { Container } from "@repo/core/application/di/types";
import { claimStore } from "@repo/core/application/store/claimStore";
import { closeStore } from "@repo/core/application/store/closeStore";
import { editStoreFacts } from "@repo/core/application/store/editStoreFacts";
import { findOwnerStore } from "@repo/core/application/store/findOwnerStore";
import { getPublicStore } from "@repo/core/application/store/getPublicStore";
import { reopenStore } from "@repo/core/application/store/reopenStore";
import { restoreStore } from "@repo/core/application/store/restoreStore";
import { setStorePhoto } from "@repo/core/application/store/setStorePhoto";
import { unverifyStore } from "@repo/core/application/store/unverifyStore";
import { verifyOwnerStore } from "@repo/core/application/store/verifyOwnerStore";
import { withdrawStore } from "@repo/core/application/store/withdrawStore";
import { OWNER_SESSION_HOURS } from "@repo/core/domain/account/entity";
import type { OwnerSignInCallback } from "@repo/core/domain/account/ports/ownerIdentityProvider";
import type { OwnerActor } from "@repo/core/domain/shared/actor";
import { StoreId } from "@repo/core/domain/shared/id";
import { getCookie, setCookie } from "@tanstack/react-start/server";
import type { OwnerCommand, PhotoUpload } from "@/components/owner/schema";
import type { SignInFailure } from "@/components/owner/search";
import { withPublicIcon } from "./publicIcon";
import { allowsIntake, COOKIE } from "./viewer";

const OWNER_COOKIE = "__Host-wynd-owner";
/** Ties the way back from the social service to the device that left for it. */
const STATE_COOKIE = "__Host-wynd-owner-state";
const STATE_MINUTES = 30;

async function currentOwner(container: Container): Promise<OwnerActor | null> {
  const token = getCookie(OWNER_COOKIE);
  return token ? resolveOwner({ container, input: { token } }) : null;
}

/** Runs `work` for the owner who signed in on the device. */
async function withOwner<T>(
  container: Container,
  work: (owner: OwnerActor) => Promise<T>,
): Promise<T | Readonly<{ kind: "SignedOut" }>> {
  const owner = await currentOwner(container);
  return owner ? work(owner) : { kind: "SignedOut" };
}

/** Where to send the owner to sign in. */
export function leaveForSignIn(container: Container): string {
  const input = { provider: "instagram" } as const;
  const { url, state } = beginOwnerSignIn({ container, input });
  setCookie(STATE_COOKIE, state, { ...COOKIE, maxAge: STATE_MINUTES * 60 });
  return url;
}

const callbackIn = (query: URLSearchParams): OwnerSignInCallback => {
  const code = query.get("code");
  return code && !query.has("error")
    ? { kind: "code", code }
    : { kind: "error", error: query.get("error") ?? "" };
};

const FAILURES = {
  SignInDenied: "canceled",
  NotEligible: "personal",
  ProviderUnavailable: "unavailable",
} as const satisfies Record<string, SignInFailure>;

/** Signs the owner in and verifies their store. `null` when nothing failed. */
export async function returnFromSignIn(
  container: Container,
  query: URLSearchParams,
): Promise<SignInFailure | null> {
  const expectedState = getCookie(STATE_COOKIE) || null;
  setCookie(STATE_COOKIE, "", { ...COOKIE, maxAge: 0 });
  if (!(await allowsIntake(container))) return "unavailable";
  const result = await signInOwner({
    container,
    input: {
      provider: "instagram",
      callback: callbackIn(query),
      state: query.get("state") ?? "",
      expectedState,
    },
  });
  if (result.kind !== "SignedIn") return FAILURES[result.kind];
  const { token, owner } = result;
  const maxAge = OWNER_SESSION_HOURS * 60 * 60;
  setCookie(OWNER_COOKIE, token, { ...COOKIE, maxAge });
  const verified = await verifyOwnerStore({ container, input: { owner } });
  return verified.kind === "Conflict" ? "conflict" : null;
}

async function publicStoreOf(container: Container, storeId: StoreId) {
  const result = await getPublicStore({ container, input: { storeId } });
  if (result.kind !== "Public") return null;
  const { name, category, address, location, iconUrl, photoUrl } =
    withPublicIcon(result.store);
  return { name, category, address, location, iconUrl, photoUrl };
}

/** What the owner can do, or the store whose page led a stranger here. */
export async function loadOwnerPage(
  container: Container,
  storeId: string | null,
) {
  const page = await withOwner(container, async (owner) => {
    const { handle } = owner;
    const found = await findOwnerStore({ container, input: { owner } });
    switch (found.kind) {
      case "Owned":
        return { ...found, store: withPublicIcon(found.store), handle };
      case "Unregistered": {
        // Nobody verified this one yet. See `withPublicIcon`.
        const registration = { ...found.registration, iconUrl: null };
        return { ...found, registration, handle };
      }
      case "NotClaimable": {
        const { storeId } = found;
        return { kind: "NotClaimable" as const, handle, storeId };
      }
      case "Claimable": {
        // One that is not public was withdrawn.
        const store = await publicStoreOf(container, found.storeId);
        return { kind: "Claimable" as const, handle, store };
      }
    }
  });
  return page.kind === "SignedOut"
    ? {
        kind: page.kind,
        store:
          storeId === null
            ? null
            : await publicStoreOf(container, StoreId.create(storeId)),
      }
    : page;
}

export function runOwnerCommand(container: Container, command: OwnerCommand) {
  return withOwner(container, async (owner) => {
    if (command.action === "verify") {
      return verifyOwnerStore({ container, input: { owner } });
    }
    if (command.action === "register") {
      return claimStore({ container, input: { owner, ...command.facts } });
    }
    const opened = {
      storeId: StoreId.create(command.storeId),
      version: command.version,
    };
    const managed = { ...opened, manager: { kind: "owner", owner } as const };
    const owned = { ...opened, owner };
    switch (command.action) {
      case "edit":
        return editStoreFacts({
          container,
          input: { ...managed, ...command.facts },
        });
      case "close":
        return closeStore({ container, input: managed });
      case "reopen":
        return reopenStore({ container, input: managed });
      case "withdraw":
        return withdrawStore({ container, input: owned });
      case "restore":
        return restoreStore({ container, input: owned });
      case "unverify":
        return unverifyStore({ container, input: owned });
      case "removePhoto":
        return setStorePhoto({ container, input: { ...owned, photo: null } });
    }
  });
}

export function uploadPhoto(
  container: Container,
  { storeId, version, photo }: PhotoUpload,
) {
  return withOwner(container, async (owner) =>
    setStorePhoto({
      container,
      input: {
        owner,
        storeId: StoreId.create(storeId),
        version,
        photo: {
          bytes: new Uint8Array(await photo.arrayBuffer()),
          contentType: photo.type,
        },
      },
    }),
  );
}
