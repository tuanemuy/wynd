import type { Place, StoreLink, StoreName } from "./valueObject";

type Facts = Readonly<{ name: StoreName | null; place: Place | null }>;

const SAVERS_TO_LIST = 2;

/** Who makes a store under the registration policy. */
export type IntakeOrigin = "userSave" | "admin" | "survey";

/** Decides whether a store is listed without an admin. */
export const RegistrationPolicy = {
  /** Whether the store has what a listing needs. */
  hasListingFacts: <T extends Facts>(
    facts: T,
  ): facts is T & { name: StoreName; place: Place } =>
    facts.name !== null && facts.place !== null,

  decide: (
    facts: Facts & Readonly<{ favored: boolean }>,
    saverCount: number,
  ): "listed" | "awaitingConfirmation" | "awaitingAddress" =>
    RegistrationPolicy.hasListingFacts(facts) &&
    (facts.favored || saverCount >= SAVERS_TO_LIST)
      ? "listed"
      : RegistrationPolicy.waiting(facts.place),

  /** Whether a link can be the reason to favor a store. */
  favorable: (link: StoreLink): boolean => link.kind === "instagram",

  favors: (link: StoreLink, professional: boolean): boolean =>
    RegistrationPolicy.favorable(link) && professional,

  /** The one who saves a store by its URL counts from the start. */
  saversAtCreation: (origin: IntakeOrigin): number =>
    origin === "userSave" ? 1 : 0,

  waiting: (place: Place | null) =>
    place ? "awaitingConfirmation" : "awaitingAddress",
};
