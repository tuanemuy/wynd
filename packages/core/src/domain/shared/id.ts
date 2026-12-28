declare const idBrand: unique symbol;

export type Id<TName extends string> = string & {
  readonly [idBrand]: TName;
};

export type StoreId = Id<"StoreId">;
export type UserId = Id<"UserId">;
export type ReportId = Id<"ReportId">;
export type SurveyId = Id<"SurveyId">;

/**
 * Ids are opaque: the format belongs to the `IdGenerator`, so any non-empty
 * string is accepted. An empty one is a defect of the caller.
 */
export function idFactory<T extends Id<string>>(name: string) {
  return {
    create: (raw: string): T => {
      if (raw === "") throw new Error(`${name} must not be empty`);
      return raw as T;
    },
  };
}

export const StoreId = idFactory<StoreId>("StoreId");
export const UserId = idFactory<UserId>("UserId");
export const ReportId = idFactory<ReportId>("ReportId");
export const SurveyId = idFactory<SurveyId>("SurveyId");
