import { env } from "cloudflare:test";
import { isSystemError } from "@repo/core/application/errors";
import type { ByteRange } from "@repo/core/application/ports/mapArchive";
import { beforeEach, describe, expect, it } from "vitest";
import { createR2MapArchive, MAP_ARCHIVE_KEY } from "../mapArchive";

const archive = createR2MapArchive(env.MAP);

const read = async (range: ByteRange | null) => {
  const part = await archive.read(range);
  if (part?.kind !== "Part") return part;
  const { body, etag, ...rest } = part;
  expect(etag).toMatch(/^".+"$/);
  const bytes = [...new Uint8Array(await new Response(body).arrayBuffer())];
  return { ...rest, bytes };
};

describe("createR2MapArchive", () => {
  beforeEach(async () => {
    await env.MAP.put(MAP_ARCHIVE_KEY, new Uint8Array([0, 1, 2, 3, 4]));
  });

  it.each([
    ["all of the archive", null, 0, [0, 1, 2, 3, 4]],
    ["a part", { offset: 1, length: 2 }, 1, [1, 2]],
    ["the last byte", { offset: 4, length: 1 }, 4, [4]],
    ["a part up to the end", { offset: 3, length: 100 }, 3, [3, 4]],
  ])("reads %s", async (_, range, offset, bytes) => {
    expect(await read(range)).toEqual({
      kind: "Part",
      range: { offset, length: bytes.length },
      size: 5,
      bytes,
    });
  });

  it("reads nothing behind the end", async () => {
    expect(await read({ offset: 5, length: 1 })).toEqual({
      kind: "OutOfRange",
      size: 5,
    });
  });

  it.each([
    null,
    { offset: 0, length: 1 },
  ])("reads null when there is no archive", async (range) => {
    await env.MAP.delete(MAP_ARCHIVE_KEY);
    expect(await read(range)).toBeNull();
  });

  it("reports a failure of the bucket as an outage", async () => {
    const failing = createR2MapArchive({
      get: async () => {
        throw new Error("down");
      },
    } as unknown as typeof env.MAP);
    await expect(failing.read(null)).rejects.toSatisfy(isSystemError);
  });
});
