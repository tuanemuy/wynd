const URL_IN_TEXT = /https?:\/\/[^\s<>"'、。「」（）]+/i;
/** Of the sentence around a URL, not of the URL. */
const PUNCTUATION_AT_END = /[)\].,!?]+$/;

/**
 * The URL in what a share menu gave. Some devices put it into the text, or into
 * the title. Empty when there is none.
 */
export function sharedUrl(
  shared: Readonly<Record<"url" | "text" | "title", unknown>>,
): string {
  for (const value of [shared.url, shared.text, shared.title]) {
    if (typeof value !== "string") continue;
    const [found] = URL_IN_TEXT.exec(value) ?? [];
    if (found) return found.replace(PUNCTUATION_AT_END, "");
  }
  return "";
}
