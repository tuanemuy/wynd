import { CATEGORIES } from "@repo/core/domain/store/valueObject";
import { z } from "zod";
import { storeParamsSchema } from "@/components/store/schema";

/** Far over what a name and an address have. */
const longText = z.string().max(4000);
const facts = z.object({
  name: longText,
  address: longText,
  category: z.enum(CATEGORIES),
});
const opened = storeParamsSchema.extend({ version: z.number().int() });

export const ownerPageSchema = z.object({
  /** The store whose page led here. */
  storeId: z.string().min(1).nullable(),
});

/** What an owner does, to the store that is open as of its version. */
export const ownerCommandSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("verify") }),
  z.object({ action: z.literal("register"), facts }),
  opened.extend({ action: z.literal("edit"), facts }),
  opened.extend({
    action: z.enum([
      "close",
      "reopen",
      "withdraw",
      "restore",
      "unverify",
      "removePhoto",
    ]),
  }),
]);
export type OwnerCommand = z.infer<typeof ownerCommandSchema>;

/** The fields of the form that sends a photo. */
export const photoSchema = z
  .instanceof(FormData)
  .transform((form): Record<string, unknown> => Object.fromEntries(form))
  .pipe(
    storeParamsSchema.extend({
      version: z.coerce.number().int(),
      photo: z.instanceof(Blob),
    }),
  );
export type PhotoUpload = z.infer<typeof photoSchema>;
