import { z } from "zod";
import { parseRange } from "./range";
import { parseCategories } from "./search";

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
