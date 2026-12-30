import { type LiveStore, Store } from "@repo/core/domain/store/entity";
import type {
  DirectoryUnavailable,
  PlaceDirectory,
} from "@repo/core/domain/store/ports/placeDirectory";
import {
  Address,
  type Category,
  type StoreFacts,
  StoreName,
} from "@repo/core/domain/store/valueObject";
import { err, ok, type Result } from "@repo/core/lib/result";

export type StoreFactsInput = Readonly<{
  name: string;
  address: string;
  category: Category;
}>;

export type StoreFactsError =
  | Readonly<{ kind: "InvalidName" | "InvalidAddress" | "AddressNotFound" }>
  | DirectoryUnavailable;

/**
 * Checks what was typed and finds where the address is, unless `store` has it
 * already. Call it before the scope: it asks a service.
 */
export async function resolveFacts(
  places: Pick<PlaceDirectory, "geocode">,
  store: LiveStore | null,
  input: StoreFactsInput,
): Promise<Result<StoreFacts, StoreFactsError>> {
  const name = StoreName.parse(input.name);
  if (!name.ok || !name.value) return err({ kind: "InvalidName" });
  const parsed = Address.parse(input.address);
  if (!parsed.ok || !parsed.value) return err({ kind: "InvalidAddress" });
  const address = parsed.value;
  const known = store && Store.locationFor(store, address);
  const found = known ? ok(known) : await places.geocode(address);
  if (!found.ok) return found;
  return found.value
    ? ok({
        name: name.value,
        place: { address, location: found.value },
        category: input.category,
      })
    : err({ kind: "AddressNotFound" });
}
