import { env } from "cloudflare:test";
import { isSystemError } from "@repo/core/application/errors";
import type { ImageStorage } from "@repo/core/domain/store/ports/imageStorage";
import type { ImageKey } from "@repo/core/domain/store/valueObject";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createR2ImageStorage } from "../imageStorage";

const TEN_MIB = 10 * 2 ** 20;

const image = (signature: string, size = 1024) => {
  const bytes = new Uint8Array(size);
  bytes.set(Uint8Array.from(signature, (char) => char.charCodeAt(0)));
  return bytes;
};
const PNG = "\x89PNG\r\n\x1a\n";
const B1 = image(PNG);
const GIF = image("GIF89a");
const TEXT = image("<!doctype html>");

/** Answers for the URLs of a test. Nothing else can be reached. */
const pages = new Map<string, () => Response>();
const fetcher = vi.fn(async (url: string | URL | Request) => {
  const page = pages.get(String(url));
  if (!page) throw new TypeError("Unreachable");
  return page();
});
const serve = (url: string, body: BodyInit | null, init?: ResponseInit) =>
  pages.set(url, () => new Response(body, init));

const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const images = createR2ImageStorage(env.IMAGES, logger, fetcher);

const INVALID = { ok: false, error: { kind: "InvalidImage" } };
const UNAVAILABLE = { ok: false, error: { kind: "ImageUnavailable" } };

const keyOf = (
  put: Awaited<ReturnType<ImageStorage["put" | "putFromUrl"]>>,
): ImageKey => {
  if (!put.ok) throw new Error(put.error.kind);
  return put.value;
};
const putMany = async (count: number) => {
  const keys: ImageKey[] = [];
  for (let i = 0; i < count; i++) {
    keys.push(keyOf(await images.put(B1, "image/png")));
  }
  return keys;
};
/** A time after everything that was put. */
const now = async () => {
  await new Promise((resolve) => setTimeout(resolve, 5));
  return new Date();
};

beforeEach(async () => {
  pages.clear();
  fetcher.mockClear();
  const { objects } = await env.IMAGES.list();
  await env.IMAGES.delete(objects.map(({ key }: { key: string }) => key));
});

describe("ImageStorage: R2", () => {
  const expectKept = async (bytes: Uint8Array, type: string) => {
    const key = keyOf(await images.put(bytes, type));
    expect(await images.read(key)).toEqual(bytes);
  };

  it("TC-ports-imageStorage-01 keeps a PNG", () => expectKept(B1, "image/png"));

  it("TC-ports-imageStorage-02 keeps a JPEG", () =>
    expectKept(image("\xff\xd8\xff\xe0"), "image/jpeg"));

  it("TC-ports-imageStorage-03 keeps a WebP", () =>
    expectKept(image("RIFF....WEBPVP8 "), "image/webp"));

  it("TC-ports-imageStorage-04 refuses a GIF", async () => {
    expect(await images.put(GIF, "image/gif")).toEqual(INVALID);
  });

  it("TC-ports-imageStorage-05 refuses what is no image", async () => {
    expect(await images.put(TEXT, "image/png")).toEqual(INVALID);
  });

  it("TC-ports-imageStorage-06 refuses one byte over 10 MiB", async () => {
    expect(await images.put(image(PNG, TEN_MIB + 1), "image/png")).toEqual(
      INVALID,
    );
  });

  it("TC-ports-imageStorage-07 keeps exactly 10 MiB", async () => {
    const bytes = image(PNG, TEN_MIB);
    const stored = await images.read(
      keyOf(await images.put(bytes, "image/png")),
    );
    expect(stored?.byteLength).toBe(TEN_MIB);
    expect(Buffer.from(stored ?? []).equals(Buffer.from(bytes))).toBe(true);
  });

  it("TC-ports-imageStorage-08 gives the same image a new key", async () => {
    const [first, second] = await putMany(2);
    expect(first).not.toBe(second);
    expect(await images.read(first as ImageKey)).toEqual(B1);
    expect(await images.read(second as ImageKey)).toEqual(B1);
  });

  const URL = "https://cdn.example/i.png";

  it("TC-ports-imageStorage-09 takes an image from a URL", async () => {
    serve(URL, B1);
    const key = keyOf(await images.putFromUrl(URL));
    expect(await images.read(key)).toEqual(B1);
  });

  it("TC-ports-imageStorage-10 finds nothing at a URL", async () => {
    serve(URL, "Not found", { status: 404 });
    expect(await images.putFromUrl(URL)).toEqual(UNAVAILABLE);
  });

  it("TC-ports-imageStorage-11 cannot reach the host of a URL", async () => {
    expect(await images.putFromUrl(URL)).toEqual(UNAVAILABLE);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("TC-ports-imageStorage-12 refuses a GIF from a URL", async () => {
    serve(URL, GIF, { headers: { "Content-Type": "image/png" } });
    expect(await images.putFromUrl(URL)).toEqual(INVALID);
  });

  it("TC-ports-imageStorage-13 refuses a page from a URL", async () => {
    serve(URL, TEXT);
    expect(await images.putFromUrl(URL)).toEqual(INVALID);
  });

  it("TC-ports-imageStorage-14 refuses one byte over 10 MiB from a URL", async () => {
    serve(URL, image(PNG, TEN_MIB + 1));
    expect(await images.putFromUrl(URL)).toEqual(INVALID);
  });

  it("TC-ports-imageStorage-16 deletes an image", async () => {
    const [key] = (await putMany(1)) as [ImageKey];
    await images.delete(key);
    expect(await images.read(key)).toBeNull();
  });

  it("TC-ports-imageStorage-17 deletes an image twice", async () => {
    const [key] = (await putMany(1)) as [ImageKey];
    await images.delete(key);
    await images.delete(key);
    expect(await images.read(key)).toBeNull();
  });

  const listed = (keys: readonly ImageKey[]) => ({ keys, nextCursor: null });

  it("TC-ports-imageStorage-18 lists images in the order they were put", async () => {
    const keys = await putMany(3);
    expect(await images.listKeys(await now(), null, 500)).toEqual(listed(keys));
  });

  it("TC-ports-imageStorage-19 leaves out an image put later", async () => {
    const keys = await putMany(1);
    const time = await now();
    await putMany(1);
    expect(await images.listKeys(time, null, 500)).toEqual(listed(keys));
  });

  it("TC-ports-imageStorage-20 lists nothing from before the first image", async () => {
    const time = await now();
    await putMany(1);
    expect(await images.listKeys(time, null, 500)).toEqual(listed([]));
  });

  it("TC-ports-imageStorage-21 lists a single image", async () => {
    const keys = await putMany(1);
    expect(await images.listKeys(await now(), null, 500)).toEqual(listed(keys));
  });

  it("TC-ports-imageStorage-22 lists 500 images at once", async () => {
    const keys = await putMany(500);
    expect(await images.listKeys(await now(), null, 500)).toEqual(listed(keys));
  });

  it("TC-ports-imageStorage-23 lists the image after the first 500", async () => {
    const keys = await putMany(501);
    const time = await now();
    const first = await images.listKeys(time, null, 500);
    expect(first.keys).toEqual(keys.slice(0, 500));
    expect(first.nextCursor).not.toBeNull();
    expect(await images.listKeys(time, first.nextCursor, 500)).toEqual(
      listed(keys.slice(500)),
    );
  });

  it("TC-ports-imageStorage-24 pages through the images", async () => {
    const keys = await putMany(5);
    const time = await now();
    const found: (readonly ImageKey[])[] = [];
    let cursor: string | null = null;
    do {
      const page = await images.listKeys(time, cursor, 2);
      found.push(page.keys);
      cursor = page.nextCursor;
    } while (cursor !== null);
    expect(found).toEqual([keys.slice(0, 2), keys.slice(2, 4), keys.slice(4)]);
  });

  it("TC-ports-imageStorage-25 does not list a deleted image", async () => {
    const [K1, K2] = (await putMany(2)) as [ImageKey, ImageKey];
    await images.delete(K1);
    expect(await images.listKeys(await now(), null, 500)).toEqual(listed([K2]));
  });

  it("TC-ports-imageStorage-26 refuses a PNG that is called a JPEG", async () => {
    expect(await images.put(B1, "image/jpeg")).toEqual(INVALID);
  });

  it("TC-ports-imageStorage-27 refuses a limit of 0", async () => {
    await putMany(1);
    await expect(images.listKeys(await now(), null, 0)).rejects.toThrow();
  });

  it("TC-ports-imageStorage-28 goes on after a deleted image", async () => {
    const keys = await putMany(4);
    const time = await now();
    const first = await images.listKeys(time, null, 2);
    await images.delete(keys[1] as ImageKey);
    expect(await images.listKeys(time, first.nextCursor, 2)).toEqual(
      listed(keys.slice(2)),
    );
  });
});

describe("createR2ImageStorage", () => {
  const key = (raw: string) => raw as ImageKey;

  it("reads null for an image that is not there", async () => {
    expect(await images.read(key("missing"))).toBeNull();
  });

  it("names the path that serves the image", () => {
    expect(images.publicUrl(key("a/b"))).toBe("/images/a%2Fb");
  });

  it("reports a failure of the bucket as an outage", async () => {
    const fail = async () => {
      throw new Error("down");
    };
    const failing = createR2ImageStorage(
      {
        get: fail,
        put: fail,
        list: fail,
        delete: fail,
      } as unknown as typeof env.IMAGES,
      logger,
      fetcher,
    );
    for (const call of [
      failing.read(key("a")),
      failing.put(B1, "image/png"),
      failing.listKeys(new Date(), null, 1),
      failing.delete(key("a")),
    ]) {
      await expect(call).rejects.toSatisfy(isSystemError);
    }
    // An intake goes on without the picture, and leaves a trace of it.
    serve("https://cdn.example/a.png", B1);
    expect(await failing.putFromUrl("https://cdn.example/a.png")).toEqual(
      UNAVAILABLE,
    );
    expect(logger.error).toHaveBeenCalledOnce();
  });

  it("gives up on a server that does not answer", async () => {
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(AbortSignal.abort());
    const silent: typeof fetch = (_, init) =>
      new Promise((_, reject) => {
        if (init?.signal?.aborted) reject(init.signal.reason);
      });
    const waiting = createR2ImageStorage(env.IMAGES, logger, silent);
    expect(await waiting.putFromUrl("https://cdn.example/a.png")).toEqual(
      UNAVAILABLE,
    );
    expect(timeout).toHaveBeenCalledExactlyOnceWith(10_000);
    timeout.mockRestore();
  }, 5000);

  it("refuses a limit over 500", async () => {
    await expect(images.listKeys(new Date(), null, 501)).rejects.toThrow();
  });

  it("does not list what the app did not put", async () => {
    await env.IMAGES.put("0-other", B1);
    await env.IMAGES.put("seed-icon", B1);
    const keys = await putMany(1);
    expect(await images.listKeys(await now(), null, 1)).toEqual({
      keys,
      nextCursor: null,
    });
  });
});

describe("putFromUrl", () => {
  const TARGET = "https://cdn.example/i.png";

  it.each([
    "http://cdn.example/i.png",
    "https://127.0.0.1/i.png",
    "https://2130706433/i.png",
    "https://0x7f.1/i.png",
    "https://169.254.169.254/latest/meta-data",
    "https://[::1]/i.png",
    "https://localhost/i.png",
    "https://metadata.google.internal/i.png",
    "https://printer.local./i.png",
    "https://intranet/i.png",
    "https://user:pass@cdn.example/i.png",
    "https://cdn.example:8443/i.png",
    "data:image/png;base64,iVBORw0KGgo=",
    "i.png",
    "",
  ])("requests nothing for %j", async (url) => {
    expect(await images.putFromUrl(url)).toEqual(UNAVAILABLE);
    expect(fetcher).not.toHaveBeenCalled();
  });

  const redirect = (from: string, to: string) =>
    serve(from, null, { status: 302, headers: { Location: to } });

  it("follows a redirect to another public host", async () => {
    redirect(TARGET, "https://b.example/x");
    redirect("https://b.example/x", "/y");
    serve("https://b.example/y", B1);
    expect((await images.putFromUrl(TARGET)).ok).toBe(true);
  });

  it("does not follow a redirect to a private address", async () => {
    redirect(TARGET, "https://10.0.0.1/i.png");
    expect(await images.putFromUrl(TARGET)).toEqual(UNAVAILABLE);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("does not follow a redirect without HTTPS", async () => {
    redirect(TARGET, "http://b.example/");
    expect(await images.putFromUrl(TARGET)).toEqual(UNAVAILABLE);
  });

  it("follows three redirects and no more", async () => {
    for (let i = 0; i < 3; i++) {
      redirect(`https://a.example/${i}`, `https://a.example/${i + 1}`);
    }
    serve("https://a.example/3", B1);
    expect((await images.putFromUrl("https://a.example/0")).ok).toBe(true);
    redirect("https://a.example/before", "https://a.example/0");
    expect(await images.putFromUrl("https://a.example/before")).toEqual(
      UNAVAILABLE,
    );
  });

  it("stops reading a body that has no end", async () => {
    let sent = 0;
    const chunk = new Uint8Array(2 ** 20);
    const cancel = vi.fn();
    pages.set(
      TARGET,
      () =>
        new Response(
          new ReadableStream({
            pull: (controller) => {
              sent++;
              controller.enqueue(chunk);
            },
            cancel,
          }),
        ),
    );
    expect(await images.putFromUrl(TARGET)).toEqual(INVALID);
    expect(sent).toBeLessThan(15);
    expect(cancel).toHaveBeenCalled();
  });

  it("goes by the stated length before it reads", async () => {
    const pull = vi.fn();
    pages.set(TARGET, () => {
      const response = new Response(
        new ReadableStream({ pull }, { highWaterMark: 0 }),
      );
      response.headers.set("Content-Length", String(TEN_MIB + 1));
      return response;
    });
    expect(await images.putFromUrl(TARGET)).toEqual(INVALID);
    expect(pull).not.toHaveBeenCalled();
  });

  it("finds nothing when the connection breaks", async () => {
    pages.set(
      TARGET,
      () =>
        new Response(
          new ReadableStream({
            start: (controller) => controller.enqueue(B1),
            pull: (controller) => controller.error(new Error("reset")),
          }),
        ),
    );
    expect(await images.putFromUrl(TARGET)).toEqual(UNAVAILABLE);
  });
});
