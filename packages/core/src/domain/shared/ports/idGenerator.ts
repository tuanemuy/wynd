export interface IdGenerator {
  /** Returns a new UUID. */
  newId(): string;
}
