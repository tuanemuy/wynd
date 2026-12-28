import { z } from "zod";

export const storeParamsSchema = z.object({ storeId: z.string().min(1) });
