import { z } from "zod";
import { storeParamsSchema } from "@/components/store/schema";

/** Far over what a memo may have, so that the usecase can refuse it. */
const MAX_MEMO_INPUT = 10_000;

export const recordSchema = storeParamsSchema;

export const visitSchema = recordSchema.extend({ visitId: z.string().min(1) });

export const memoSchema = recordSchema.extend({
  memo: z.string().max(MAX_MEMO_INPUT),
});
