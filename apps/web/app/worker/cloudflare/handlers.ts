import type { ScheduledController } from "@cloudflare/workers-types";
import type { Container } from "@repo/core/application/di/types";

export type Job = Readonly<{
  name: string;
  run: (container: Container) => Promise<unknown>;
}>;

/**
 * The jobs of each cron. `[triggers] crons` of the wrangler configs must list
 * exactly these crons.
 */
export type Schedule = Readonly<Record<string, readonly Job[]>>;

export const SCHEDULE: Schedule = {};

/**
 * Runs every job of the cron that fired, even after one fails, and fails the
 * invocation in the end so that Cloudflare records it.
 */
export async function handleScheduled(
  { cron }: Pick<ScheduledController, "cron">,
  container: Container,
  schedule: Schedule = SCHEDULE,
): Promise<void> {
  const jobs = schedule[cron];
  if (!jobs) throw new Error(`No job is scheduled for "${cron}"`);

  const failed: string[] = [];
  for (const { name, run } of jobs) {
    try {
      await run(container);
    } catch (error) {
      failed.push(name);
      container.logger.error(`[cron] ${name} failed`, { cron, cause: error });
    }
  }
  if (failed.length > 0) {
    throw new Error(`Scheduled jobs failed: ${failed.join(", ")}`);
  }
}
