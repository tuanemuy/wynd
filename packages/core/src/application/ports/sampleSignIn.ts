export type SampleAccount = Readonly<{
  accountId: string;
  handle: string;
  professional: boolean;
}>;

/** Who signs in on the made-up page, or what happens to the sign-in. */
export type SampleSignInAnswer =
  | Readonly<{ kind: "allow"; account: SampleAccount }>
  | Readonly<{ kind: "cancel" | "refusePersonal" | "outage" }>;

/** The page of a social service that asks an owner, on a local machine. */
export interface SampleSignIn {
  /** Where the service sends the owner back to with the answer. */
  answer(state: string, answer: SampleSignInAnswer): string;
}
