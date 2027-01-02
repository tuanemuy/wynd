import { z } from "zod";
import { isLocation, parseRange } from "./range";
import { parseCategories } from "./search";

export const MAX_QUERY_LENGTH = 100;

export const destinationsInputSchema = z.object({
  query: z.string().max(MAX_QUERY_LENGTH),
  /** Where the user looks, if anywhere. */
  near: z
    .object({ lat: z.number(), lng: z.number() })
    .refine((point) => isLocation(point))
    .nullish(),
});

/** The range and the categories as the URL holds them. */
export const nearbyInputSchema = z.object({
  range: z.string().transform((raw, context) => {
    const range = parseRange(raw);
    if (range) return range;
    context.addIssue({ code: "custom", message: "Invalid range" });
    return z.NEVER;
  }),
  categories: z.string().optional().transform(parseCategories),
});
