import {
  Conflict,
  type UnitOfWork,
} from "@repo/core/domain/shared/ports/unitOfWork";
import { describe, expect, it } from "vitest";
import { runUnitOfWork } from "../runUnitOfWork";

type Result = { kind: "Done" | "Refused" };

/** Tells what the scope ended with, and runs the work as often as asked. */
const scope = (runs = 1) => {
  const ended: string[] = [];
  const unitOfWork: UnitOfWork<null> = {
    run: async (work) => {
      for (let run = 1; run < runs; run++) await work(null).catch(() => {});
      try {
        const result = await work(null);
        ended.push("committed");
        return result;
      } catch (error) {
        ended.push("rolled back");
        throw error;
      }
    },
  };
  return { ended, unitOfWork };
};

describe("runUnitOfWork", () => {
  it("returns what the work returns", async () => {
    const { ended, unitOfWork } = scope();
    const result = await runUnitOfWork<null, Result>(unitOfWork, async () => ({
      kind: "Done",
    }));
    expect(result).toEqual({ kind: "Done" });
    expect(ended).toEqual(["committed"]);
  });

  it("undoes the scope and returns the result it is given", async () => {
    const { ended, unitOfWork } = scope();
    const result = await runUnitOfWork<null, Result>(
      unitOfWork,
      async (_, rollBack) => rollBack({ kind: "Refused" }),
    );
    expect(result).toEqual({ kind: "Refused" });
    expect(ended).toEqual(["rolled back"]);
  });

  it("forgets a result of an earlier run", async () => {
    let runs = 0;
    const { unitOfWork } = scope(2);
    const failure = new Error("outage");
    await expect(
      runUnitOfWork<null, Result>(unitOfWork, async (_, rollBack) => {
        runs++;
        if (runs === 1) rollBack({ kind: "Refused" });
        throw failure;
      }),
    ).rejects.toBe(failure);
  });

  it("returns a conflict, and throws everything else", async () => {
    const failing = (error: Error): UnitOfWork<null> => ({
      run: () => Promise.reject(error),
    });
    const work = async () => ({ kind: "Done" }) as const;
    expect(await runUnitOfWork(failing(new Conflict()), work)).toEqual({
      kind: "Conflict",
    });
    const outage = new Error("outage");
    await expect(runUnitOfWork(failing(outage), work)).rejects.toBe(outage);
  });
});
