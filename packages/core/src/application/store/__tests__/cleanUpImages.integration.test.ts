import { env } from "cloudflare:test";
import {
  addStore,
  draftStore,
  imageKey,
  ownership,
  publishedStore,
  unwrap,
} from "@repo/core/adapters/d1/__tests__/fixtures";
import { createD1Repositories } from "@repo/core/adapters/d1/persistence";
import type { ImageStorage } from "@repo/core/domain/store/ports/imageStorage";
import {
  type ImageKey,
  StoreProfile,
} from "@repo/core/domain/store/valueObject";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { container } from "../../__tests__/container";
import type { Container } from "../../di/types";
import { cleanUpImages } from "../cleanUpImages";

const { images } = container;
const PNG = Uint8Array.from("\x89PNG\r\n\x1a\n", (c) => c.charCodeAt(0));
const put = async () => unwrap(await images.put(PNG, "image/png"));
const profile = (iconKey: ImageKey) =>
  unwrap(StoreProfile.create({ iconKey, bio: null }));

const HOUR_MS = 60 * 60 * 1000;
const runAt = (time: number, used: Partial<Container> = {}) =>
  cleanUpImages({
    container: { ...container, clock: { now: () => new Date(time) }, ...used },
  });
/** The job, that many hours after the images were put. */
const runAfter = (hours: number, used: Partial<Container> = {}) =>
  runAt(Date.now() + hours * HOUR_MS, used);

beforeEach(async () => {
  for (const { key } of (await env.IMAGES.list()).objects) {
    await env.IMAGES.delete(key);
  }
});

describe("cleanUpImages", () => {
  it("TC-store-cleanUpImages-01 deletes an image that no store shows", async () => {
    const K1 = await put();
    expect(await runAfter(25)).toBe(1);
    expect(await images.read(K1)).toBeNull();
  });

  it("TC-store-cleanUpImages-02 keeps the icons and the photos of stores", async () => {
    const [K2, K3] = [await put(), await put()];
    await addStore(draftStore(1, undefined, { profile: profile(K2) }));
    await addStore(
      publishedStore(
        2,
        "B",
        {},
        {
          status: { kind: "closed" },
          ownership: ownership("luna2", undefined, K3),
        },
      ),
    );
    expect(await runAfter(25)).toBe(0);
    expect(await images.read(K2)).toEqual(PNG);
    expect(await images.read(K3)).toEqual(PNG);
  });

  it("TC-store-cleanUpImages-03 keeps an image that was just put", async () => {
    const K4 = await put();
    expect(await runAfter(1)).toBe(0);
    expect(await images.read(K4)).toEqual(PNG);
  });

  it("keeps an image for 24 hours, and not a moment longer", async () => {
    const K = await put();
    // The key starts with the time that the image was put at.
    const until = Number(K.split("-")[0]) + 24 * HOUR_MS;
    expect(await runAt(until)).toBe(0);
    expect(await images.read(K)).toEqual(PNG);
    expect(await runAt(until + 1)).toBe(1);
    expect(await images.read(K)).toBeNull();
  });

  it("TC-store-cleanUpImages-04 deletes what a run that stopped left", async () => {
    const [K5, K6] = [await put(), await put()];
    const cutOff: ImageStorage = {
      ...images,
      delete: async (key) => {
        if (key === K6) throw new Error("cut off");
        await images.delete(key);
      },
    };
    await expect(runAfter(25, { images: cutOff })).rejects.toThrow("cut off");
    expect(await images.read(K6)).toEqual(PNG);

    expect(await runAfter(25)).toBe(1);
    expect(await images.read(K5)).toBeNull();
    expect(await images.read(K6)).toBeNull();
  });

  it("deletes the images around the one that a store shows", async () => {
    const keys = [await put(), await put(), await put()] as const;
    await addStore(publishedStore(1, "A", { profile: profile(keys[1]) }));
    expect(await runAfter(25)).toBe(2);
    expect(await Promise.all(keys.map(images.read))).toEqual([null, PNG, null]);
  });

  it("lets two runs at once delete the same images", async () => {
    const K = await put();
    await Promise.all([runAfter(25), runAfter(25)]);
    expect(await images.read(K)).toBeNull();
  });

  /** A storage of made-up keys, which lists `limit` of them at a time. */
  const storageOf = (count: number) => {
    const keys = Array.from({ length: count }, (_, i) =>
      imageKey(`K${String(i).padStart(5, "0")}`),
    );
    const left = new Set(keys);
    const storage: ImageStorage = {
      ...images,
      listKeys: async (_, cursor, limit) => {
        const rest = [...left].filter((key) => key > (cursor ?? ""));
        const page = rest.slice(0, limit);
        return {
          keys: page,
          nextCursor: rest.length > limit ? (page.at(-1) ?? null) : null,
        };
      },
      delete: async (key) => void left.delete(key),
    };
    return { storage, left };
  };

  it("deletes 500 images in one run", async () => {
    const { storage, left } = storageOf(500);
    expect(await runAfter(25, { images: storage })).toBe(500);
    expect(left.size).toBe(0);
  });

  it("leaves the image after the first 500 to the next run", async () => {
    const { storage, left } = storageOf(501);
    expect(await runAfter(25, { images: storage })).toBe(500);
    expect([...left]).toEqual([imageKey("K00500")]);
    expect(await runAfter(25, { images: storage })).toBe(1);
  });

  it("gets past pages of images that stores show", async () => {
    const { storage, left } = storageOf(1001);
    const last = imageKey("K01000");
    const repositories = {
      ...container.repositories,
      stores: {
        ...container.repositories.stores,
        isImageReferenced: async (key: ImageKey) => key !== last,
      },
    };
    expect(await runAfter(25, { images: storage, repositories })).toBe(1);
    expect(left.has(last)).toBe(false);
  });

  it("asks for all images of a page in one query of an index", async () => {
    const { storage, left } = storageOf(1201);
    await addStore(
      publishedStore(1, "A", { profile: profile(imageKey("K01200")) }),
    );
    const prepare = vi.fn((sql: string) => env.DB.prepare(sql));
    const repositories = createD1Repositories({
      prepare,
    } as unknown as typeof env.DB);
    const used = {
      images: storage,
      repositories,
    };
    for (const key of [...left].slice(0, 900)) await storage.delete(key);
    expect(await runAfter(25, used)).toBe(300);
    expect(prepare).toHaveBeenCalledTimes(1);
    const { results } = await env.DB.prepare(
      `EXPLAIN QUERY PLAN ${prepare.mock.calls[0]?.[0]}`,
    )
      .bind("[]", "[]")
      .all();
    const plan = (results as { detail: string }[]).map(({ detail }) => detail);
    expect(plan.join()).toContain("stores_icon");
    expect(plan.join()).toContain("stores_photo");
    expect(plan.join()).not.toContain("SCAN stores");
  });
});
