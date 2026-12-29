import type { Container } from "@repo/core/application/di/types";
import type { LogMeta } from "@repo/core/application/ports/logger";
import { describe, expect, it } from "vitest";
import { handleScheduled, type Job, SCHEDULE } from "../handlers";

function setup() {
  const ran: string[] = [];
  const errors: { message: string; meta: LogMeta | undefined }[] = [];
  const container = {
    logger: {
      error: (message: string, meta?: LogMeta) =>
        errors.push({ message, meta }),
    },
  } as unknown as Container;
  const job = (name: string, failure?: Error): Job => ({
    name,
    run: async (given) => {
      expect(given).toBe(container);
      ran.push(name);
      if (failure) throw failure;
    },
  });
  return { ran, errors, container, job };
}

describe("handleScheduled", () => {
  it("runs only the jobs of the cron that fired, in order", async () => {
    const { ran, errors, container, job } = setup();
    await handleScheduled({ cron: "0 * * * *" }, container, {
      "* * * * *": [job("other")],
      "0 * * * *": [job("first"), job("second")],
    });
    expect(ran).toEqual(["first", "second"]);
    expect(errors).toEqual([]);
  });

  it("runs the remaining jobs after one fails, then reports the failure", async () => {
    const { ran, errors, container, job } = setup();
    const cause = new Error("down");
    await expect(
      handleScheduled({ cron: "0 * * * *" }, container, {
        "0 * * * *": [job("broken", cause), job("fine")],
      }),
    ).rejects.toThrow("Scheduled jobs failed: broken");
    expect(ran).toEqual(["broken", "fine"]);
    expect(errors).toEqual([
      { message: "[cron] broken failed", meta: { cron: "0 * * * *", cause } },
    ]);
  });

  it("fails for a cron without jobs", async () => {
    const { container } = setup();
    await expect(
      handleScheduled({ cron: "5 * * * *" }, container, {}),
    ).rejects.toThrow('No job is scheduled for "5 * * * *"');
  });
});

describe("SCHEDULE", () => {
  it("moves the surveys on every minute and cleans up every hour", () => {
    const names = Object.entries(SCHEDULE).map(([cron, jobs]) => [
      cron,
      jobs.map(({ name }) => name),
    ]);
    expect(names).toEqual([
      ["* * * * *", ["runSurveySteps"]],
      ["0 * * * *", ["cleanUpImages", "cleanUpAccountTokens"]],
    ]);
  });
});
