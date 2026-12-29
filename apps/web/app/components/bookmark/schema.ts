import { GeoPoint } from "@repo/core/domain/shared/geo";
import { z } from "zod";
import { storeParamsSchema } from "@/components/store/schema";

/** Far over what a memo may have, so that the usecase can refuse it. */
const MAX_MEMO_INPUT = 10_000;

export const recordSchema = storeParamsSchema;

/** Far over what a URL, a name and an address have. */
const MAX_URL_SAVE_INPUT = 4000;
const hintText = z
  .string()
  .max(MAX_URL_SAVE_INPUT)
  .transform((text) => text.trim() || null);

export const urlSaveSchema = z.object({
  url: z.string().max(MAX_URL_SAVE_INPUT),
  name: hintText,
  address: hintText,
  /** The center of what the user looks at. */
  near: z
    .object({ lat: z.number(), lng: z.number() })
    .refine((near) => GeoPoint.create(near).ok)
    .nullable(),
});

export const visitSchema = recordSchema.extend({ visitId: z.string().min(1) });

export const memoSchema = recordSchema.extend({
  memo: z.string().max(MAX_MEMO_INPUT),
});
