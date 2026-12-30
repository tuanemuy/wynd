import type { LinkProfileSource } from "@repo/core/domain/store/ports/linkProfileSource";
import { err, ok } from "@repo/core/lib/result";

/**
 * Asks no service, for a deployment without access to one. Stores are then
 * saved as when Instagram can't be reached, and an admin completes them.
 */
export const NoLinkProfileSource: LinkProfileSource = {
  fetch: async (link) =>
    link.kind === "instagram" ? err({ kind: "SourceUnavailable" }) : ok(null),
};
