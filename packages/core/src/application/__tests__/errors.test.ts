import { describe, expect, it, vi } from "vitest";

// Re-evaluating the modules yields a second set of classes, which is what the
// SSR and RSC module graphs hold in one process.
async function loadGraph() {
  vi.resetModules();
  return {
    ...(await import("@repo/core/domain/shared/ports/unitOfWork")),
    ...(await import("@repo/core/application/errors")),
  };
}

const thrower = await loadGraph();
const catcher = await loadGraph();

describe("error guards across module graphs", () => {
  it.each([
    [new thrower.UnauthorizedError("X", "x"), ["Application", "Unauthorized"]],
    [new thrower.ForbiddenError("X", "x"), ["Application", "Forbidden"]],
    [
      new thrower.SystemError(thrower.SystemErrorCode.DatabaseError, "x"),
      ["Application", "System"],
    ],
    [new thrower.Conflict("x"), ["Conflict"]],
    [new thrower.NestedUnitOfWork("x"), ["NestedUnitOfWork"]],
    [new Error("x"), []],
    [null, []],
  ])("%s", (error, expected) => {
    const guards = {
      Application: catcher.isApplicationError,
      Unauthorized: catcher.isUnauthorizedError,
      Forbidden: catcher.isForbiddenError,
      System: catcher.isSystemError,
      Conflict: catcher.isConflict,
      NestedUnitOfWork: catcher.isNestedUnitOfWork,
    };
    const matched = Object.entries(guards)
      .filter(([, guard]) => guard(error))
      .map(([name]) => name);
    expect(matched).toEqual(expected);
  });
});
