import { afterEach, expect, it, vi } from "vitest";
import { sendRecord } from "../sendRecord";

afterEach(() => vi.unstubAllGlobals());

const deferred = <T,>() => {
  let resolve = (_: T) => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const settle = () => new Promise((resolve) => setTimeout(resolve));

it("sends a record only after the one before it was answered", async () => {
  const first = deferred<{ kind: "Saved" }>();
  const second = vi.fn(async () => ({ kind: "Saved" }) as const);
  const sent = [sendRecord(() => first.promise), sendRecord(second)];
  await settle();
  expect(second).not.toHaveBeenCalled();
  first.resolve({ kind: "Saved" });
  await Promise.all(sent);
  expect(second).toHaveBeenCalledTimes(1);
});

it("sends the next record after one that failed", async () => {
  const failed = sendRecord(() => Promise.reject(new Error("down")));
  const next = sendRecord(async () => ({ kind: "Saved" }) as const);
  await expect(failed).rejects.toThrow("down");
  await expect(next).resolves.toEqual({ kind: "Saved" });
});

it("sends again, once, when the user became part of an account", async () => {
  const send = vi
    .fn<() => Promise<{ kind: string }>>()
    .mockResolvedValueOnce({ kind: "UnknownUser" })
    .mockResolvedValueOnce({ kind: "Saved" });
  await expect(sendRecord(send)).resolves.toEqual({ kind: "Saved" });

  const always = vi.fn(async () => ({ kind: "UnknownUser" }) as const);
  await expect(sendRecord(always)).resolves.toEqual({ kind: "UnknownUser" });
  expect(always).toHaveBeenCalledTimes(2);
});

it("holds the lock of the browser, so that other tabs wait", async () => {
  const request = vi.fn(
    (_name: string, _options: unknown, work: () => Promise<unknown>) => work(),
  );
  vi.stubGlobal("navigator", { locks: { request } });
  await sendRecord(async () => ({ kind: "Saved" }) as const);
  expect(request).toHaveBeenCalledTimes(1);
});

it("sends without the lock when it does not come, and only once", async () => {
  vi.stubGlobal("navigator", {
    locks: {
      request: () => Promise.reject(new DOMException("", "TimeoutError")),
    },
  });
  const send = vi.fn(async () => ({ kind: "Saved" }) as const);
  await sendRecord(send);
  expect(send).toHaveBeenCalledTimes(1);

  vi.stubGlobal("navigator", {
    locks: { request: (_: string, __: unknown, work: () => unknown) => work() },
  });
  const failing = vi.fn(() => Promise.reject(new Error("down")));
  await expect(sendRecord(failing)).rejects.toThrow("down");
  expect(failing).toHaveBeenCalledTimes(1);
});
