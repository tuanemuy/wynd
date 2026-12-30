import type {
  D1Database,
  Fetcher,
  R2Bucket,
  RateLimit,
  SendEmail,
} from "@cloudflare/workers-types";

/** The bindings, `[vars]` and secrets of the Worker. */
export type ServerEnv = Readonly<{
  DB: D1Database;
  IMAGES: R2Bucket;
  MAP: R2Bucket;
  /** The static files, with the fonts of the preview images. */
  ASSETS: Fetcher;
  GUEST_LIMITER: RateLimit;
  INTAKE_LIMITER: RateLimit;
  LOGIN_LIMITER: RateLimit;
  LOGIN_EMAIL_LIMITER: RateLimit;
  REPORT_LIMITER: RateLimit;
  APP_URL: string;
  /** "cloudflare", or "sample" to keep the mails on a local machine. */
  MAILER: string;
  /** For "cloudflare": the binding, and the address the mails come from. */
  EMAIL?: SendEmail;
  MAIL_FROM?: string;
  /**
   * "instagram", "none" to ask no service, or "sample" for made-up accounts on
   * a local machine.
   */
  LINK_PROFILE_SOURCE: string;
  /** Secrets, for "instagram". */
  INSTAGRAM_USER_ID?: string;
  INSTAGRAM_ACCESS_TOKEN?: string;
  /**
   * "instagram", "none" to let no owner in, or "sample" for a made-up page to
   * sign in on, on a local machine.
   */
  OWNER_IDENTITY_PROVIDER: string;
  /** Secrets, for "instagram": the app of Meta. */
  META_APP_ID?: string;
  META_APP_SECRET?: string;
  META_LOGIN_CONFIG_ID?: string;
}>;

export type Setting = keyof ServerEnv;

/**
 * Where a wrangler config declares each setting. Every setting has to be here,
 * and `deployConfig.test.ts` compares the configs with it.
 */
export const DECLARED_AS = {
  DB: "d1_databases",
  IMAGES: "r2_buckets",
  MAP: "r2_buckets",
  ASSETS: "assets",
  GUEST_LIMITER: "ratelimits",
  INTAKE_LIMITER: "ratelimits",
  LOGIN_LIMITER: "ratelimits",
  LOGIN_EMAIL_LIMITER: "ratelimits",
  REPORT_LIMITER: "ratelimits",
  EMAIL: "send_email",
  APP_URL: "vars",
  MAILER: "vars",
  MAIL_FROM: "vars",
  LINK_PROFILE_SOURCE: "vars",
  OWNER_IDENTITY_PROVIDER: "vars",
  INSTAGRAM_USER_ID: "secrets",
  INSTAGRAM_ACCESS_TOKEN: "secrets",
  META_APP_ID: "secrets",
  META_APP_SECRET: "secrets",
  META_LOGIN_CONFIG_ID: "secrets",
} as const satisfies Record<Setting, string>;

/** What each value of a setting that selects a service needs besides itself. */
export const SERVICES = {
  MAILER: { cloudflare: ["EMAIL", "MAIL_FROM"], sample: [] },
  LINK_PROFILE_SOURCE: {
    instagram: ["INSTAGRAM_USER_ID", "INSTAGRAM_ACCESS_TOKEN"],
    none: [],
    sample: [],
  },
  OWNER_IDENTITY_PROVIDER: {
    instagram: ["META_APP_ID", "META_APP_SECRET", "META_LOGIN_CONFIG_ID"],
    none: [],
    sample: [],
  },
} as const satisfies Partial<
  Record<Setting, Readonly<Record<string, readonly Setting[]>>>
>;

type Selector = keyof typeof SERVICES;
const SELECTORS = Object.keys(SERVICES) as Selector[];

const OPTIONAL: ReadonlySet<Setting> = new Set(
  SELECTORS.flatMap((name) => Object.values(SERVICES[name]).flat()),
);
const REQUIRED = (Object.keys(DECLARED_AS) as Setting[]).filter(
  (name) => !OPTIONAL.has(name),
);

const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

function appUrlProblem(appUrl: string): string | null {
  const url = URL.canParse(appUrl) ? new URL(appUrl) : null;
  if (url?.origin !== appUrl) {
    return `APP_URL "${appUrl}" is not an origin such as https://wynd.example`;
  }
  return url.protocol === "https:" || LOCAL_HOSTS.includes(url.hostname)
    ? null
    : `APP_URL "${appUrl}" is not https`;
}

function serviceProblems(env: ServerEnv, name: Selector): string[] {
  const service = env[name];
  if (!service) return [];
  const needs = new Map<string, readonly Setting[]>(
    Object.entries(SERVICES[name]),
  );
  const needed = needs.get(service);
  if (!needed) {
    return [`${name} "${service}" is none of ${[...needs.keys()].join(", ")}`];
  }
  if (
    service === "sample" &&
    URL.canParse(env.APP_URL) &&
    !LOCAL_HOSTS.includes(new URL(env.APP_URL).hostname)
  ) {
    return [`${name} "sample" is only for local use`];
  }
  return needed
    .filter((each) => !env[each])
    .map((each) => `${each} is not set, which ${name} "${service}" needs`);
}

/**
 * Throws when the Worker is not set up to run, with all that is wrong. It names
 * settings, and never the value of a secret.
 */
export function assertServerEnv(env: ServerEnv): void {
  const appUrl = env.APP_URL ? appUrlProblem(env.APP_URL) : null;
  const problems = [
    ...REQUIRED.filter((name) => !env[name]).map(
      (name) => `${name} is not set`,
    ),
    ...(appUrl ? [appUrl] : []),
    ...SELECTORS.flatMap((name) => serviceProblems(env, name)),
  ];
  if (problems.length > 0) {
    throw new Error(`The Worker is not set up: ${problems.join("; ")}`);
  }
}
