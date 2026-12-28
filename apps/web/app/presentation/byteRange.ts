import type { ByteRange } from "@repo/core/application/ports/mapArchive";

/**
 * One range of a `Range` header with a start. A server may answer any other
 * header with the whole file, which `null` stands for.
 */
export function parseByteRange(header: string | null): ByteRange | null {
  const match = /^bytes=(\d{1,15})-(\d{1,15})?$/.exec(header ?? "");
  if (!match) return null;
  const offset = Number(match[1]);
  const end =
    match[2] === undefined ? Number.MAX_SAFE_INTEGER : Number(match[2]);
  return end < offset ? null : { offset, length: end - offset + 1 };
}
