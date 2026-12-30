import type { D1Database } from "@cloudflare/workers-types";
import type {
  Repositories,
  UnitsOfWork,
} from "@repo/core/application/di/types";
import { createUserDirectory } from "@repo/core/domain/account/userDirectory";
import { createSaverCounter } from "@repo/core/domain/bookmark/saverCounter";
import { createStoreAttachments } from "@repo/core/domain/bookmark/storeAttachments";
import { createUserAttachments } from "@repo/core/domain/bookmark/userAttachments";
import type { ImageKey } from "@repo/core/domain/store/valueObject";
import { joined } from "./joined";
import { createLoginLinkRepository } from "./repositories/loginLinkRepository";
import { createOwnerSessionRepository } from "./repositories/ownerSessionRepository";
import { createReportRepository } from "./repositories/reportRepository";
import { createSaveRepository } from "./repositories/saveRepository";
import {
  createStoreRepository,
  readReferencedImages,
} from "./repositories/storeRepository";
import { createSurveyRepository } from "./repositories/surveyRepository";
import { createUserRepository } from "./repositories/userRepository";
import { createUserSessionRepository } from "./repositories/userSessionRepository";
import type { Scope } from "./scope";
import { createRepository, createUnitOfWork } from "./unitOfWork";

const createStoreTx = (scope: Scope) => ({
  stores: createStoreRepository(scope),
  savers: createSaverCounter(createSaveRepository(scope)),
});

/** The moves of one scope go in turn, because they may write the same saves. */
const inTurn = <T extends { moveTo(from: never, to: never): Promise<void> }>(
  scope: Scope,
  { moveTo }: T,
) => ({
  moveTo: ((from, to) =>
    scope.inTurn("attachments", () => moveTo(from, to))) as T["moveTo"],
});

export function createD1Repositories(d1: D1Database): Repositories {
  const { referencedImages } = createRepository(d1, (scope) => ({
    referencedImages: (keys: readonly ImageKey[]) =>
      readReferencedImages(scope, keys),
  }));
  return {
    stores: {
      ...createRepository(d1, createStoreRepository),
      isImageReferenced: joined(async (keys: readonly ImageKey[]) => {
        const referenced = await referencedImages(keys);
        return (key) => referenced.has(key);
      }),
    },
    saves: createRepository(d1, createSaveRepository),
    users: createRepository(d1, createUserRepository),
    sessions: createRepository(d1, createUserSessionRepository),
    loginLinks: createRepository(d1, createLoginLinkRepository),
    ownerSessions: createRepository(d1, createOwnerSessionRepository),
    reports: createRepository(d1, createReportRepository),
    surveys: createRepository(d1, createSurveyRepository),
  };
}

export function createD1UnitsOfWork(d1: D1Database): UnitsOfWork {
  return {
    store: createUnitOfWork(d1, createStoreTx),
    storeMerge: createUnitOfWork(d1, (scope) => ({
      ...createStoreTx(scope),
      attachments: inTurn(
        scope,
        createStoreAttachments(createSaveRepository(scope)),
      ),
    })),
    bookmark: createUnitOfWork(d1, (scope) => ({
      ...createStoreTx(scope),
      saves: createSaveRepository(scope),
      users: createUserDirectory(createUserRepository(scope)),
    })),
    account: createUnitOfWork(d1, (scope) => ({
      users: createUserRepository(scope),
      sessions: createUserSessionRepository(scope),
      loginLinks: createLoginLinkRepository(scope),
      attachments: inTurn(
        scope,
        createUserAttachments(createSaveRepository(scope)),
      ),
    })),
    report: createUnitOfWork(d1, (scope) => ({
      reports: createReportRepository(scope),
    })),
    survey: createUnitOfWork(d1, (scope) => ({
      ...createStoreTx(scope),
      surveys: createSurveyRepository(scope),
    })),
  };
}
