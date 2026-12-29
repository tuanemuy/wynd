import {
  CodedError,
  hasBrand,
  type SerializedErrorBase,
} from "@repo/core/lib/error";

export type { FieldErrors } from "@repo/core/lib/error";

const APPLICATION_ERROR = Symbol.for("@repo/core/ApplicationError");

export type SerializedUnauthorizedError = SerializedErrorBase & {
  kind: "unauthorized";
};

export type SerializedForbiddenError = SerializedErrorBase & {
  kind: "forbidden";
};

export type SerializedSystemError = SerializedErrorBase & {
  kind: "system";
};

export abstract class ApplicationError<
  TCode extends string = string,
> extends CodedError<TCode> {
  override readonly name: string = "ApplicationError";
  readonly [APPLICATION_ERROR] = true;
}

export function isApplicationError(error: unknown): error is ApplicationError {
  return hasBrand(error, APPLICATION_ERROR);
}

/**
 * The actor is not signed in, or the session is no longer valid.
 * `ForbiddenError` is for an actor who is signed in but not allowed.
 */
export class UnauthorizedError extends ApplicationError {
  override readonly name = "UnauthorizedError";

  override toSerialized(): SerializedUnauthorizedError {
    return {
      kind: "unauthorized",
      code: this.code,
      message: this.message,
    };
  }
}

export function isUnauthorizedError(
  error: unknown,
): error is UnauthorizedError {
  return (
    isApplicationError(error) && error.toSerialized().kind === "unauthorized"
  );
}

export class ForbiddenError extends ApplicationError {
  override readonly name = "ForbiddenError";

  override toSerialized(): SerializedForbiddenError {
    return {
      kind: "forbidden",
      code: this.code,
      message: this.message,
    };
  }
}

export function isForbiddenError(error: unknown): error is ForbiddenError {
  return isApplicationError(error) && error.toSerialized().kind === "forbidden";
}

/**
 * `DatabaseError` is a failure of the storage itself. `DataIntegrityError` is a
 * stored value that breaks the shape or the invariants the code relies on, so
 * it points at a migration or at a manual change of the data.
 */
export const SystemErrorCode = {
  DatabaseError: "DATABASE_ERROR",
  DataIntegrityError: "DATA_INTEGRITY_ERROR",
  ImageStorageError: "IMAGE_STORAGE_ERROR",
  MapStorageError: "MAP_STORAGE_ERROR",
  FontStorageError: "FONT_STORAGE_ERROR",
} as const;
export type SystemErrorCode =
  (typeof SystemErrorCode)[keyof typeof SystemErrorCode];

export class SystemError extends ApplicationError<SystemErrorCode> {
  override readonly name = "SystemError";

  override toSerialized(): SerializedSystemError {
    return {
      kind: "system",
      code: this.code,
      message: this.message,
    };
  }
}

export function isSystemError(error: unknown): error is SystemError {
  return isApplicationError(error) && error.toSerialized().kind === "system";
}
