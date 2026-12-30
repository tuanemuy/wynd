// Only for the server: import it inside a handler.

import { listMySaves } from "@repo/core/application/bookmark/listMySaves";
import { saveStoreByUrl } from "@repo/core/application/bookmark/saveStoreByUrl";
import type { Container } from "@repo/core/application/di/types";
import { GeoPoint } from "@repo/core/domain/shared/geo";
import { StoreLink } from "@repo/core/domain/store/valueObject";
import { withPublicIcon } from "./publicIcon";
import { allowsIntake, withNewUser } from "./viewer";

/** Saves the store of a URL for the user of the device. */
export async function saveByUrl(
  container: Container,
  {
    url,
    name,
    address,
    near,
  }: Readonly<{
    url: string;
    name: string | null;
    address: string | null;
    near: Readonly<{ lat: number; lng: number }> | null;
  }>,
) {
  // Neither a guest nor the limit is spent on what can't be saved anyway.
  const link = StoreLink.parse(url);
  if (!link.ok) return link.error;
  if (!(await allowsIntake(container))) {
    return { kind: "TooManyIntakes" as const };
  }
  const center = near && GeoPoint.create(near);
  return withNewUser(container, async (userId) => {
    const result = await saveStoreByUrl({
      container,
      input: {
        userId,
        url,
        name,
        address,
        near: center?.ok ? center.value : null,
      },
    });
    switch (result.kind) {
      case "AlreadySaved": {
        const input = { userId, categories: null };
        const saves = await listMySaves({ container, input });
        const save = saves.find(({ storeId }) => storeId === result.storeId);
        return { ...result, store: save ? withPublicIcon(save.store) : null };
      }
      case "NotSavable":
        // Nothing of the store: it is not public. The URL is the user's own.
        return { ...result, link: link.value.url };
      default:
        return result;
    }
  });
}
