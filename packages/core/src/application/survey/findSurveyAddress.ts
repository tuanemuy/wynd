import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { GeoPoint } from "@repo/core/domain/shared/geo";
import type { Address } from "@repo/core/domain/store/valueObject";
import type { ServiceArgs } from "../types";

/** The address that names the area around `center`. `null` when none is known. */
export async function findSurveyAddress({
  container: { places },
  input: { center },
}: ServiceArgs<{
  admin: AdminActor;
  center: GeoPoint;
}>): Promise<Address | null> {
  const address = await places.addressNear(center);
  return address.ok ? address.value : null;
}
