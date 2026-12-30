import { CATEGORIES } from "@repo/core/domain/store/valueObject";
import { z } from "zod";
import { storeParamsSchema } from "@/components/store/schema";

/** Far over what a URL, a name and an address have. */
const longText = z.string().max(4000);

export const MAX_QUERY_LENGTH = 200;
/** Of 50 items each. */
export const MAX_PAGES = 20;

export const listingsSchema = z.object({
  query: z.string().min(1).max(MAX_QUERY_LENGTH).nullable(),
  pages: z.number().int().min(1).max(MAX_PAGES),
});

const facts = z.object({
  name: longText,
  address: longText,
  category: z.enum(CATEGORIES),
});

const opened = storeParamsSchema.extend({ version: z.number().int() });

/** What an admin does to the store that is open, as of its version. */
export const storeCommandSchema = z.discriminatedUnion("action", [
  opened.extend({
    action: z.enum(["register", "review"]),
    /** `null` leaves the facts of the store as they are. */
    facts: facts.nullable(),
  }),
  opened.extend({ action: z.literal("edit"), facts }),
  opened.extend({ action: z.enum(["reject", "close", "reopen", "revoke"]) }),
  opened.extend({ action: z.literal("removeLink"), url: longText }),
  opened.extend({
    action: z.literal("merge"),
    targetId: z.string().min(1),
    targetVersion: z.number().int(),
  }),
]);
export type StoreCommand = z.infer<typeof storeCommandSchema>;

export const reportClosingSchema = z.object({
  reportId: z.string().min(1),
  how: z.enum(["resolve", "dismiss"]),
});
export type ReportClosing = z.infer<typeof reportClosingSchema>;

export const addStoreSchema = z.object({ url: longText });

export const surveyCenterSchema = z.object({
  lat: z.number(),
  lng: z.number(),
});
export type SurveyCenter = z.output<typeof surveyCenterSchema>;

/** Which areas can be surveyed is for the usecase to tell. */
export const surveyAreaSchema = surveyCenterSchema.extend({
  radiusMeters: z.number(),
});
export type SurveyArea = z.output<typeof surveyAreaSchema>;

export const surveyParamsSchema = z.object({ surveyId: z.string().min(1) });
