import type { VisitId } from "@repo/core/domain/bookmark/valueObject";
import type { StoreId, UserId } from "@repo/core/domain/shared/id";
import type { Instant } from "@repo/core/domain/shared/instant";
import { Store } from "@repo/core/domain/store/entity";
import type { Category } from "@repo/core/domain/store/valueObject";
import { imageUrls } from "../store/imageUrls";
import type { ServiceArgs } from "../types";
import { savedStores } from "./savedStores";

export type MyVisit = Readonly<{
  visitId: VisitId;
  visitedAt: Instant;
  store: Readonly<{
    id: StoreId;
    name: string | null;
    category: Category;
    /** The URL of the first link. */
    link: string;
    iconUrl: string | null;
    photoUrl: string | null;
    /** Whether the owner verified the store. */
    verified: boolean;
    isPublic: boolean;
  }>;
}>;

/** Newest first. */
export async function listMyVisits({
  container: { repositories, images },
  input: { userId },
}: ServiceArgs<{ userId: UserId }>): Promise<readonly MyVisit[]> {
  const saved = await savedStores(repositories, userId);
  return saved
    .flatMap(({ save, store }) => {
      const summary = {
        id: store.id,
        name: store.name,
        category: store.category,
        link: store.links[0].url,
        ...imageUrls(store, images),
        isPublic: Store.isPublic(store),
      };
      return save.visits.map(({ id, visitedAt }) => ({
        visitId: id,
        visitedAt,
        store: summary,
      }));
    })
    .sort((a, b) => b.visitedAt.getTime() - a.visitedAt.getTime());
}
