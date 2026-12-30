import { z } from "zod";

export const GRAPH_API = "https://graph.facebook.com/v27.0";
const TIMEOUT_MS = 10_000;

const failedSchema = z.object({
  error: z.object({
    type: z.string().optional(),
    code: z.number(),
    error_subcode: z.number().optional(),
  }),
});

export type GraphAnswer<T> =
  | Readonly<{ kind: "found"; value: T }>
  /** The service answered with an error, which its `code` names. */
  | Readonly<{
      kind: "failed";
      status: number;
      code: number;
      type: string | undefined;
      subcode: number | undefined;
    }>
  /** No answer, or none of a known shape. `reason` is safe to log. */
  | Readonly<{ kind: "none"; reason: Readonly<Record<string, unknown>> }>;

/**
 * Asks the Graph API. The URL holds a token or a secret, so neither it nor an
 * error that may name it leaves this function.
 */
export async function askGraph<T>(
  url: URL,
  schema: z.ZodType<T>,
): Promise<GraphAnswer<T>> {
  let status: number;
  let answer: unknown;
  try {
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    status = response.status;
    answer = await response.json();
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    return { kind: "none", reason: { reason: name } };
  }
  const found = schema.safeParse(answer);
  if (found.success) return { kind: "found", value: found.data };
  const failed = failedSchema.safeParse(answer);
  if (!failed.success) return { kind: "none", reason: { status } };
  const { code, type, error_subcode: subcode } = failed.data.error;
  return { kind: "failed", status, code, type, subcode };
}
