import type { Place, StoreName } from "./valueObject";

type Facts = Readonly<{ name: StoreName | null; place: Place | null }>;

const SAVERS_TO_LIST = 2;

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

  waiting: (place: Place | null) =>
    place ? "awaitingConfirmation" : "awaitingAddress",
};
