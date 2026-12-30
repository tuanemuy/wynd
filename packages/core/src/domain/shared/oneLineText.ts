import { err, ok, type Result } from "@repo/core/lib/result";

declare const oneLineTextBrand: unique symbol;

/** One line of 1 to `TMax` characters, without surrounding whitespace. */
export type OneLineText<TMax extends number> = string & {
  readonly [oneLineTextBrand]: TMax;
};

export type InvalidOneLineText = Readonly<{ kind: "InvalidOneLineText" }>;

const LINE_BREAK = /[\n\v\f\r\u0085\u2028\u2029]/;

export const OneLineText = {
  /**
   * Trims the input. `null` stands for "none", which is what blank input means.
   * Characters are counted as code points.
   */
  parse: <TMax extends number>(
    raw: string,
    max: TMax,
  ): Result<OneLineText<TMax> | null, InvalidOneLineText> => {
    const value = raw.trim();
    if (value === "") return ok(null);
    if (LINE_BREAK.test(value) || [...value].length > max) {
      return err({ kind: "InvalidOneLineText" });
    }
    return ok(value as OneLineText<TMax>);
  },
};
