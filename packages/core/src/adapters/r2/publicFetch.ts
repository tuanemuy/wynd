const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 10_000;
/** Names that a private network gives a meaning of its own. */
const PRIVATE_SUFFIXES = [
  "localhost",
  "local",
  "localdomain",
  "internal",
  "intranet",
  "lan",
  "home.arpa",
];

/**
 * Whether a server on the internet is meant. A name can still lead to a private
 * address, but a Worker on Cloudflare has no private network to reach.
 */
export function isPublicHttps(url: URL): boolean {
  const host = url.hostname.replace(/\.$/, "");
  return (
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    host.includes(".") &&
    // `URL` writes every form of an IPv4 address with four numbers.
    !/^[\d.]+$/.test(host) &&
    !host.startsWith("[") &&
    !PRIVATE_SUFFIXES.some((suffix) => host.endsWith(`.${suffix}`))
  );
}

/**
 * Requests a URL that someone else chose. `null` when it is not one of the
 * public internet, also after a redirect, or when nothing is there.
 */
export async function fetchPublic(
  url: string,
  fetcher: typeof fetch,
): Promise<Response | null> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let next = URL.parse(url);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!next || !isPublicHttps(next)) return null;
    let response: Response;
    try {
      response = await fetcher(next.href, { redirect: "manual", signal });
    } catch {
      return null;
    }
    if (response.ok) return response;
    await response.body?.cancel();
    const location = response.headers.get("Location");
    if (response.status < 300 || response.status > 399 || !location) {
      return null;
    }
    next = URL.parse(location, next.href);
  }
  return null;
}

/** Stops reading as soon as the body is over the limit. */
export async function readAtMost(
  response: Response,
  maxBytes: number,
): Promise<Uint8Array | "tooLarge" | "unreadable"> {
  if (Number(response.headers.get("Content-Length")) > maxBytes) {
    await response.body?.cancel();
    return "tooLarge";
  }
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) {
        await reader.cancel();
        return "tooLarge";
      }
      chunks.push(value);
    }
  } catch {
    return "unreadable";
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}
