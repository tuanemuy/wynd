import type { LoginLinkRepository } from "@repo/core/domain/account/ports/loginLinkRepository";
import type { Mailer } from "@repo/core/domain/account/ports/mailer";
import type { OwnerIdentityProvider } from "@repo/core/domain/account/ports/ownerIdentityProvider";
import type { OwnerSessionRepository } from "@repo/core/domain/account/ports/ownerSessionRepository";
import type { TokenGenerator } from "@repo/core/domain/account/ports/tokenGenerator";
import type { UserRepository } from "@repo/core/domain/account/ports/userRepository";
import type { UserSessionRepository } from "@repo/core/domain/account/ports/userSessionRepository";
import type { AccountTx } from "@repo/core/domain/account/transaction";
import type { SaveRepository } from "@repo/core/domain/bookmark/ports/saveRepository";
import type { BookmarkTx } from "@repo/core/domain/bookmark/transaction";
import type { ReportRepository } from "@repo/core/domain/report/ports/reportRepository";
import type { ReportTx } from "@repo/core/domain/report/transaction";
import type { Clock } from "@repo/core/domain/shared/ports/clock";
import type { IdGenerator } from "@repo/core/domain/shared/ports/idGenerator";
import type { UnitOfWork } from "@repo/core/domain/shared/ports/unitOfWork";
import type { ImageStorage } from "@repo/core/domain/store/ports/imageStorage";
import type { LinkProfileSource } from "@repo/core/domain/store/ports/linkProfileSource";
import type { PlaceDirectory } from "@repo/core/domain/store/ports/placeDirectory";
import type { PreviewRenderer } from "@repo/core/domain/store/ports/previewRenderer";
import type { StoreRepository } from "@repo/core/domain/store/ports/storeRepository";
import type {
  StoreMergeTx,
  StoreTx,
} from "@repo/core/domain/store/transaction";
import type { SurveyRepository } from "@repo/core/domain/survey/ports/surveyRepository";
import type { SurveyTx } from "@repo/core/domain/survey/transaction";
import type { Logger } from "../ports/logger";
import type { Mailbox } from "../ports/mailbox";
import type { MapArchive } from "../ports/mapArchive";
import type { RateLimiter } from "../ports/rateLimiter";
import type { SampleSignIn } from "../ports/sampleSignIn";

export type AppConfig = Readonly<{
  appUrl: string;
  siteName: string;
  defaultTitle: string;
  defaultDescription: string;
  themeColor: string;
}>;

/** For calls outside a unit of work. Each call commits by itself. */
export type Repositories = Readonly<{
  stores: StoreRepository;
  saves: SaveRepository;
  users: UserRepository;
  sessions: UserSessionRepository;
  loginLinks: LoginLinkRepository;
  ownerSessions: OwnerSessionRepository;
  reports: ReportRepository;
  surveys: SurveyRepository;
}>;

export type UnitsOfWork = Readonly<{
  store: UnitOfWork<StoreTx>;
  storeMerge: UnitOfWork<StoreMergeTx>;
  bookmark: UnitOfWork<BookmarkTx>;
  account: UnitOfWork<AccountTx>;
  report: UnitOfWork<ReportTx>;
  survey: UnitOfWork<SurveyTx>;
}>;

/** What requests and scheduled jobs run with. */
export type Container = Readonly<{
  config: AppConfig;
  clock: Clock;
  idGenerator: IdGenerator;
  tokenGenerator: TokenGenerator;
  logger: Logger;
  /** For the start of guests, by the address they come from. */
  guestLimiter: RateLimiter;
  /** For saves by URL, which ask other services, by the same address. */
  intakeLimiter: RateLimiter;
  /** For the mails with login links, by the address they are asked from. */
  loginLimiter: RateLimiter;
  /** For the same mails, by the email they go to. */
  loginEmailLimiter: RateLimiter;
  /** For the reports of errors, by the address they come from. */
  reportLimiter: RateLimiter;
  mailer: Mailer;
  /** What the made-up mailer kept. `null` with the real one. */
  mailbox: Mailbox | null;
  ownerIdentities: OwnerIdentityProvider;
  /** The made-up page to sign in on. `null` with the real service. */
  sampleSignIn: SampleSignIn | null;
  images: ImageStorage;
  profiles: LinkProfileSource;
  places: PlaceDirectory;
  mapArchive: MapArchive;
  previewRenderer: PreviewRenderer;
  repositories: Repositories;
  unitsOfWork: UnitsOfWork;
}>;
