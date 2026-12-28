import type {
  NotFound,
  VersionConflict,
} from "@repo/core/domain/shared/errors";
import { err, ok, type Result } from "@repo/core/lib/result";

/** Decides the version a row gets when it replaces the stored one. */
export function nextVersion(
  stored: { version: number } | undefined,
  expectedVersion: number,
): Result<number, VersionConflict | NotFound> {
  if (!stored) return err({ kind: "NotFound" });
  if (stored.version !== expectedVersion) {
    return err({ kind: "VersionConflict" });
  }
  return ok(expectedVersion + 1);
}
