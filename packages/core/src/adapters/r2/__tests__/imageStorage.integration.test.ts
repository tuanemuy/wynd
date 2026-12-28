import { env } from "cloudflare:test";
import { isSystemError } from "@repo/core/application/errors";
import type { ImageKey } from "@repo/core/domain/store/valueObject";
import { describe, expect, it } from "vitest";
import { createR2ImageStorage } from "../imageStorage";

const images = createR2ImageStorage(env.IMAGES);
const key = (raw: string) => raw as ImageKey;

describe("createR2ImageStorage", () => {
  it("reads the bytes of an image", async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    await env.IMAGES.put("read", bytes);
    expect(await images.read(key("read"))).toEqual(bytes);
  });

  it("reads null for an image that is not there", async () => {
    expect(await images.read(key("missing"))).toBeNull();
  });

  it("names the path that serves the image", () => {
    expect(images.publicUrl(key("a/b"))).toBe("/images/a%2Fb");
  });

  it("reports a failure of the bucket as an outage", async () => {
    const failing = createR2ImageStorage({
      get: async () => {
        throw new Error("down");
      },
    } as unknown as typeof env.IMAGES);
    await expect(failing.read(key("a"))).rejects.toSatisfy(isSystemError);
  });
});
