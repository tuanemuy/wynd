import {
  AWAITING_REVIEW,
  addStore,
  draftStore,
  guest,
  instagram,
  publishedStore,
  repositories,
  save,
  storeName,
  unwrapVoid,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import type { StoreManager } from "@repo/core/domain/shared/actor";
import type { Store } from "@repo/core/domain/store/entity";
import { describe, expect, it } from "vitest";
import { BY_ADMIN, byOwner, X, Y } from "../../__tests__/actors";
import type { Container } from "../../di/types";
import { editStoreFacts } from "../editStoreFacts";
import type { StoreFactsInput } from "../storeFacts";
import {
  addAt,
  IN_NEZU,
  locating,
  NEZU,
  nezu,
  ofX,
  S,
  stored,
  YANAKA,
  yanaka,
} from "./world";

const edit = (
  version: number,
  typed: Partial<StoreFactsInput> = {},
  {
    manager = BY_ADMIN,
    container = locating(),
  }: Partial<{ manager: StoreManager; container: Container }> = {},
) =>
  editStoreFacts({
    container,
    input: {
      manager,
      storeId: S,
      version,
      name: "港珈琲",
      address: NEZU,
      category: "cafe",
      ...typed,
    },
  });

const minato = { place: yanaka, links: [instagram(X.handle)] };
const listed = () => publishedStore(1, "港珈琲", minato);
const ofOwner = () =>
  publishedStore(1, "港珈琲", minato, {
    status: { kind: "listed", review: "settled" },
    ownership: ofX(),
  });
const unnamed = () =>
  draftStore(1, { kind: "awaitingAddress" }, { name: null });
const savedBy = async (...users: number[]) => {
  for (const n of users) {
    unwrapVoid(await repositories.users.insert(guest(n)));
    unwrapVoid(await repositories.saves.insert(save(n, 1)));
  }
};
const expectUnchanged = async (store: Store) =>
  expect(await stored()).toEqual(store);

describe("editStoreFacts", () => {
  it("TC-store-editStoreFacts-01 moves a store to a new address", async () => {
    const store = await addAt(listed(), 2);
    expect(await edit(2, { name: "港珈琲 根津店" })).toEqual({
      kind: "Updated",
    });
    expect(await stored()).toEqual({
      ...store,
      name: "港珈琲 根津店",
      place: nezu,
      category: "cafe",
      version: 3,
    });
  });

  it("TC-store-editStoreFacts-02 keeps the location of the same address", async () => {
    await addAt(listed(), 2);
    const container = locating({ [YANAKA]: IN_NEZU });
    expect(await edit(2, { address: YANAKA }, { container })).toEqual({
      kind: "Updated",
    });
    expect(await stored()).toMatchObject({ place: yanaka });
  });

  it("TC-store-editStoreFacts-03 gives a store the address it waited for", async () => {
    await addStore(unnamed());
    await savedBy(1);
    expect(await edit(1, { address: YANAKA })).toEqual({ kind: "Updated" });
    expect(await stored()).toMatchObject({
      kind: "draft",
      name: "港珈琲",
      status: { kind: "awaitingConfirmation", place: yanaka },
      version: 2,
    });
  });

  it("TC-store-editStoreFacts-04 leaves a rejected store rejected", async () => {
    await addAt(draftStore(1, { kind: "rejected", place: yanaka }), 3);
    expect(await edit(3)).toEqual({ kind: "Updated" });
    expect(await stored()).toMatchObject({
      status: { kind: "rejected", place: nezu },
    });
  });

  it("TC-store-editStoreFacts-05 lets the owner correct the store", async () => {
    await addAt(ofOwner(), 4);
    expect(await edit(4, {}, { manager: byOwner(X) })).toEqual({
      kind: "Updated",
    });
    expect(await stored()).toMatchObject({
      name: "港珈琲",
      place: nezu,
      category: "cafe",
    });
  });

  it("TC-store-editStoreFacts-06 refuses another owner", async () => {
    const store = await addAt(ofOwner(), 4);
    const typed = { name: "別の店", category: "bar" } as const;
    expect(await edit(4, typed, { manager: byOwner(Y) })).toEqual({
      kind: "Forbidden",
    });
    await expectUnchanged(store);
  });

  it("TC-store-editStoreFacts-07 needs a name", async () => {
    const store = await addAt(listed(), 2);
    expect(await edit(2, { name: "   ", address: YANAKA })).toEqual({
      kind: "InvalidName",
    });
    await expectUnchanged(store);
  });

  it("TC-store-editStoreFacts-09 refuses an address that is nowhere", async () => {
    const store = await addAt(listed(), 2);
    expect(await edit(2, { address: "どこにもない町1-1" })).toEqual({
      kind: "AddressNotFound",
    });
    await expectUnchanged(store);
  });

  it("TC-store-editStoreFacts-12 changes nothing while no address can be located", async () => {
    const store = await addAt(listed(), 2);
    const container = locating("unavailable");
    expect(await edit(2, {}, { container })).toEqual({
      kind: "DirectoryUnavailable",
    });
    await expectUnchanged(store);
  });

  it("TC-store-editStoreFacts-13 tells that the owner changed the store meanwhile", async () => {
    await addAt(ofOwner(), 2);
    const manager = byOwner(X);
    expect(await edit(2, { name: "港珈琲 谷中" }, { manager })).toEqual({
      kind: "Updated",
    });
    expect(await edit(2, { name: "港珈琲 根津店" })).toEqual({
      kind: "VersionConflict",
    });
    expect(await stored()).toMatchObject({ name: "港珈琲 谷中", version: 3 });
  });

  it("TC-store-editStoreFacts-14 lists the store when enough people saved it", async () => {
    await addStore(unnamed());
    await savedBy(1, 2);
    expect(await edit(1, { address: YANAKA })).toEqual({ kind: "Updated" });
    expect(await stored()).toMatchObject({
      kind: "published",
      name: "港珈琲",
      place: yanaka,
      ...AWAITING_REVIEW,
    });
  });

  it("asks nothing for an owner who may not edit", async () => {
    await addAt(ofOwner(), 4);
    const container = locating("unavailable");
    expect(await edit(4, {}, { container, manager: byOwner(Y) })).toEqual({
      kind: "Forbidden",
    });
  });

  it("notices a change made while the address is being located", async () => {
    const store = await addStore(listed());
    const container = locating();
    const { geocode } = container.places;
    const places = {
      ...container.places,
      geocode: async (address: typeof nezu.address) => {
        await repositories.stores.save(
          { ...store, name: storeName("先に直した店") },
          1,
        );
        return geocode(address);
      },
    };
    expect(await edit(1, {}, { container: { ...container, places } })).toEqual({
      kind: "VersionConflict",
    });
    expect(await stored()).toMatchObject({ name: "先に直した店" });
  });
});
