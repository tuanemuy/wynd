import type { Guest, Member, User } from "./entity";

export type LoginDecision =
  /** The guest of the device becomes the account. */
  | Readonly<{ kind: "promoteGuest"; guest: Guest }>
  | Readonly<{ kind: "createMember" }>
  /** The records of the guest become those of the account. */
  | Readonly<{ kind: "mergeGuest"; guest: Guest; account: Member }>
  /** No records move. */
  | Readonly<{ kind: "switch"; account: Member }>;

export const LoginResolution = {
  /**
   * Decides who is logged in with a link. `account` is the one with the email
   * of the link, and `current` the user of the device.
   */
  decide: (account: User | null, current: User | null): LoginDecision => {
    const guest = current?.kind === "guest" ? current : null;
    // Only a member has an email.
    if (account?.kind === "member") {
      return guest
        ? { kind: "mergeGuest", guest, account }
        : { kind: "switch", account };
    }
    return guest ? { kind: "promoteGuest", guest } : { kind: "createMember" };
  },
};
