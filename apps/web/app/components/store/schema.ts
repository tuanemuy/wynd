import { REPORT_KINDS } from "@repo/core/domain/report/entity";
import { z } from "zod";

export const storeParamsSchema = z.object({ storeId: z.string().min(1) });

export const reportSchema = storeParamsSchema.extend({
  kind: z.enum(REPORT_KINDS),
});
