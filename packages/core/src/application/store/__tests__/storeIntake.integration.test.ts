import {
  addStore,
  draftStore,
  instagram,
  publishedStore,
  repositories,
  storeId,
  unitsOfWork,
  website,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { StoreIntake } from "@repo/core/domain/store/storeIntake";
import { expect, it } from "vitest";

it("does not take a link from another store", async () => {
  const [a, b, c] = [
    instagram("a"),
    website("b.example"),
    website("c.example"),
  ];
  await addStore(publishedStore(1, "Luna", { links: [a] }));
  await addStore(publishedStore(2, "Sol", { links: [b] }));
  const facts = {
    links: [a, b, c] as const,
    name: null,
    place: null,
    placeRef: null,
    category: "other" as const,
    profile: null,
    favored: false,
  };
  const accepted = await unitsOfWork.store.run((tx) =>
    StoreIntake.accept(tx, a, { kind: "new", facts }, "survey", {
      id: storeId(9),
      now: new Date(),
    }),
  );
  expect(accepted).toEqual({
    store: publishedStore(1, "Luna", { links: [a, c], version: 2 }),
    created: false,
  });
  expect((await repositories.stores.findByLinkKey(b.key))?.id).toBe(storeId(2));
});

it("lists a store that awaits confirmation when the new link favors it", async () => {
  const site = website("a.example");
  await addStore(draftStore(1, undefined, { links: [site] }));
  const facts = {
    links: [site, instagram("a")] as const,
    name: null,
    place: null,
    placeRef: null,
    category: "other" as const,
    profile: null,
    favored: true,
  };
  const { store } = await unitsOfWork.store.run((tx) =>
    StoreIntake.accept(tx, site, { kind: "new", facts }, "survey", {
      id: storeId(9),
      now: new Date(),
    }),
  );
  expect(store.kind).toBe("published");
  expect(await repositories.stores.findById(storeId(1))).toEqual(store);
});
