import { expect, it, vi } from "vitest";
import { appServerErrorAdapter } from "../appServerErrorAdapter";
import { displayError } from "../errorDisplay";
import { extractSerializedError } from "../errorResponse";

it("carries an error thrown in another module graph to its message", async () => {
  vi.resetModules();
  const rsc = await import("../errorResponse");
  const thrown = new rsc.AppServerError({
    kind: "forbidden",
    code: "NOT_ALLOWED",
    message: "not allowed",
  });

  expect(appServerErrorAdapter.test(thrown)).toBe(true);
  expect(appServerErrorAdapter.test(new Error("x"))).toBe(false);
  const received = appServerErrorAdapter.fromSerializable(
    appServerErrorAdapter.toSerializable(thrown),
  );
  expect(displayError(extractSerializedError(received))).toBe(
    "権限がありません",
  );
});
