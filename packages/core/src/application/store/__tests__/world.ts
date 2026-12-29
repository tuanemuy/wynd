import {
  addStore,
  ownership,
  place,
  point,
  repositories,
  storeId,
  unwrap,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import type { GeoPoint } from "@repo/core/domain/shared/geo";
import type { Ownership, Store } from "@repo/core/domain/store/entity";
import { Address, type Place } from "@repo/core/domain/store/valueObject";
import { X } from "../../__tests__/actors";
import { container } from "../../__tests__/container";
import { createFakePlaceDirectory } from "../../__tests__/placeDirectory";
import type { Container } from "../../di/types";

export const S = storeId(1);
export const YANAKA = "東京都台東区谷中1-2-3";
export const NEZU = "東京都台東区根津2-3-4";
export const IN_YANAKA = point(35.72, 139.766);
export const IN_NEZU = point(35.718, 139.763);

export const placeAt = (address: string, location: GeoPoint): Place => ({
  ...place(),
  address: unwrap(Address.parse(address)),
  location,
});
export const yanaka = placeAt(YANAKA, IN_YANAKA);
export const nezu = placeAt(NEZU, IN_NEZU);

/** The real container with a directory that knows these addresses. */
export const locating = (
  addresses: Readonly<Record<string, GeoPoint>> | "unavailable" = {
    [YANAKA]: IN_YANAKA,
    [NEZU]: IN_NEZU,
  },
): Container => ({
  ...container,
  places:
    addresses === "unavailable"
      ? createFakePlaceDirectory("unavailable")
      : createFakePlaceDirectory([], [], addresses),
});

/** Adds the store, and saves it again until it has the version. */
export async function addAt<T extends Store>(
  store: T,
  version: number,
): Promise<T> {
  await addStore(store);
  for (let stored = 1; stored < version; stored += 1) {
    unwrap(await repositories.stores.save(store, stored));
  }
  return { ...store, version };
}

export const stored = (id = S) => repositories.stores.findById(id);

/** The verification of the owner X, by the given handle. */
export const ofX = (handle = X.handle): Ownership =>
  ownership(handle, X.identity);
