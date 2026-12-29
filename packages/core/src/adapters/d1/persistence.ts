import type { D1Database } from "@cloudflare/workers-types";
import type {
  Repositories,
  UnitsOfWork,
} from "@repo/core/application/di/types";
import { createUserDirectory } from "@repo/core/domain/account/userDirectory";
import { createSaverCounter } from "@repo/core/domain/bookmark/saverCounter";
import { createUserAttachments } from "@repo/core/domain/bookmark/userAttachments";
import type { UserAttachments } from "@repo/core/domain/shared/ports/userAttachments";
import { createLoginLinkRepository } from "./repositories/loginLinkRepository";
import { createReportRepository } from "./repositories/reportRepository";
import { createSaveRepository } from "./repositories/saveRepository";
import { createStoreRepository } from "./repositories/storeRepository";
import { createSurveyRepository } from "./repositories/surveyRepository";
import { createUserRepository } from "./repositories/userRepository";
import { createUserSessionRepository } from "./repositories/userSessionRepository";
import type { Scope } from "./scope";
import { createRepository, createUnitOfWork } from "./unitOfWork";

const createStoreTx = (scope: Scope) => ({
  stores: createStoreRepository(scope),
  savers: createSaverCounter(createSaveRepository(scope)),
});

const createAttachments = (scope: Scope): UserAttachments => {
  const { moveTo } = createUserAttachments(createSaveRepository(scope));
  return {
    moveTo: (from, to) => scope.inTurn("attachments", () => moveTo(from, to)),
  };
};

export function createD1Repositories(d1: D1Database): Repositories {
  return {
    stores: createRepository(d1, createStoreRepository),
    saves: createRepository(d1, createSaveRepository),
    users: createRepository(d1, createUserRepository),
    sessions: createRepository(d1, createUserSessionRepository),
    loginLinks: createRepository(d1, createLoginLinkRepository),
    reports: createRepository(d1, createReportRepository),
    surveys: createRepository(d1, createSurveyRepository),
  };
}

export function createD1UnitsOfWork(d1: D1Database): UnitsOfWork {
  return {
    store: createUnitOfWork(d1, createStoreTx),
    bookmark: createUnitOfWork(d1, (scope) => ({
      ...createStoreTx(scope),
      saves: createSaveRepository(scope),
      users: createUserDirectory(createUserRepository(scope)),
    })),
    account: createUnitOfWork(d1, (scope) => ({
      users: createUserRepository(scope),
      sessions: createUserSessionRepository(scope),
      loginLinks: createLoginLinkRepository(scope),
      attachments: createAttachments(scope),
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
