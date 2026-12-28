import type { SaverCounter } from "@repo/core/domain/shared/ports/saverCounter";
import type { StoreRepository } from "./ports/storeRepository";

export type StoreTx = Readonly<{
  stores: StoreRepository;
  savers: SaverCounter;
}>;
