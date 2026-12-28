import type { IdGenerator } from "@repo/core/domain/shared/ports/idGenerator";
import { v7 as uuidv7 } from "uuid";

export const UuidV7Generator: IdGenerator = {
  newId: () => uuidv7(),
};
