import type { AdminActor } from "@repo/core/domain/shared/actor";
import { Circle, GeoPoint } from "@repo/core/domain/shared/geo";
import { SurveyId } from "@repo/core/domain/shared/id";
import { Survey } from "@repo/core/domain/survey/entity";
import type { ServiceArgs } from "../types";

export type StartSurveyResult =
  | Readonly<{ kind: "Started"; surveyId: SurveyId }>
  | Readonly<{ kind: "InvalidArea" }>;

export async function startSurvey({
  container: { repositories, idGenerator, clock },
  input: { lat, lng, radiusMeters },
}: ServiceArgs<{
  admin: AdminActor;
  lat: number;
  lng: number;
  radiusMeters: number;
}>): Promise<StartSurveyResult> {
  const center = GeoPoint.create({ lat, lng });
  if (!center.ok) return { kind: "InvalidArea" };
  const area = Circle.create({ center: center.value, radiusMeters });
  if (!area.ok) return { kind: "InvalidArea" };
  const id = SurveyId.create(idGenerator.newId());
  await repositories.surveys.insert(Survey.start(id, area.value, clock.now()));
  return { kind: "Started", surveyId: id };
}
