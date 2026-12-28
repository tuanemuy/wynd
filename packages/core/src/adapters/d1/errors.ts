import { SystemError, SystemErrorCode } from "@repo/core/application/errors";

export function databaseError(message: string, cause?: unknown): SystemError {
  return new SystemError(SystemErrorCode.DatabaseError, message, cause);
}

export function dataIntegrityError(
  message: string,
  cause?: unknown,
): SystemError {
  return new SystemError(SystemErrorCode.DataIntegrityError, message, cause);
}
