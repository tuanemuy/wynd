import type { SaverCounter } from "@repo/core/domain/shared/ports/saverCounter";
import type { StoreAttachments } from "@repo/core/domain/shared/ports/storeAttachments";
import type { StoreRepository } from "./ports/storeRepository";

export type StoreTx = Readonly<{
  stores: StoreRepository;
  savers: SaverCounter;
}>;

export type StoreMergeTx = StoreTx &
  Readonly<{ attachments: StoreAttachments }>;
