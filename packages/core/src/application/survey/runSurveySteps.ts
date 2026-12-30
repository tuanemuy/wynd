import { StoreId } from "@repo/core/domain/shared/id";
import { isConflict } from "@repo/core/domain/shared/ports/unitOfWork";
import type { PlaceMatch } from "@repo/core/domain/store/ports/placeDirectory";
import { StoreIntake } from "@repo/core/domain/store/storeIntake";
import { CandidateScreening } from "@repo/core/domain/survey/candidateScreening";
import { Survey } from "@repo/core/domain/survey/entity";
import type { Container } from "../di/types";
import type { ServiceArgs } from "../types";

/**
 * What one run takes on. The surveys that are left go on in the next minute,
 * so that a run stays far within the time and the queries of an invocation.
 */
export const MAX_STEPS = 10;
const START_WITHIN_MS = 60_000;
const MINUTE_MS = 60_000;

/** Of the 6 connections that an invocation may have open. */
const FILLED_AT_ONCE = 5;

/** Asks other services, so call it before the scope. */
async function findCandidates(container: Container, matches: PlaceMatch[]) {
  const { profiles, places, images, idGenerator, clock } = container;
  const screened = matches.flatMap((place) => {
    const result = CandidateScreening.screen(place);
    return result.kind === "create" ? [{ place, ...result }] : [];
  });
  const candidates = [];
  for (let from = 0; from < screened.length; from += FILLED_AT_ONCE) {
    const portion = screened.slice(from, from + FILLED_AT_ONCE);
    const filled = await Promise.all(
      portion.map(async ({ place, primary, extra }) => ({
        link: primary,
        facts: await StoreIntake.fill({ profiles, places, images }, primary, {
          name: null,
          address: null,
          near: null,
          place,
          extraLinks: extra,
        }),
        made: { id: StoreId.create(idGenerator.newId()), now: clock.now() },
      })),
    );
    candidates.push(...filled);
  }
  return candidates;
}

async function takeStep(container: Container, survey: Survey): Promise<void> {
  if (survey.status.kind !== "running") return;
  const { pageToken } = survey.status;
  const page = await container.places.searchArea(survey.area, pageToken);
  const candidates = page.ok
    ? await findCandidates(container, [...page.value.places])
    : [];

  await container.unitsOfWork.survey.run(async (tx) => {
    const current = await tx.surveys.findById(survey.id);
    if (!current || !Survey.isCurrentStep(current, pageToken)) return;
    for (const { link, facts, made } of candidates) {
      await StoreIntake.accept(
        tx,
        link,
        { kind: "new", facts },
        "survey",
        made,
      );
    }
    const next = page.ok
      ? Survey.advance(current, page.value.nextPageToken)
      : Survey.fail(current);
    if (!next.ok) throw new Error(`A step failed: ${next.error.kind}`);
    const saved = await tx.surveys.save(next.value, current.version);
    // The scope read the survey, so no one can have changed it.
    if (!saved.ok) throw new Error(`A step failed: ${saved.error.kind}`);
  });
}

/** Each run starts with another survey, so that none waits forever. */
function inTurn(surveys: readonly Survey[], now: Date): readonly Survey[] {
  const ordered = [...surveys].sort((a, b) => (a.id < b.id ? -1 : 1));
  const first = Math.floor(now.getTime() / MINUTE_MS) % (ordered.length || 1);
  return [...ordered.slice(first), ...ordered.slice(0, first)];
}

/**
 * Takes each running survey one page on. A step writes its stores and the
 * progress together or nothing, so the next run repeats one that was cut off,
 * and of two runs on one page only the first writes.
 */
export async function runSurveySteps({
  container,
}: Pick<ServiceArgs<never>, "container">): Promise<void> {
  const { repositories, clock, logger } = container;
  const start = clock.now();
  const running = await repositories.surveys.listRunning();
  const failures: unknown[] = [];
  for (const survey of inTurn(running, start).slice(0, MAX_STEPS)) {
    if (clock.now().getTime() - start.getTime() >= START_WITHIN_MS) break;
    try {
      await takeStep(container, survey);
    } catch (cause) {
      if (isConflict(cause)) {
        logger.warn("A step of a survey is left to the next run", { cause });
      } else {
        failures.push(cause);
      }
    }
  }
  if (failures.length > 0) {
    throw new AggregateError(failures, `${failures.length} steps failed`);
  }
}
