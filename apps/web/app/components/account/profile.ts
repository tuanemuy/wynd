import type { MySave } from "@repo/core/application/bookmark/listMySaves";
import { municipalityOf } from "@/components/store/area";

/** What the account of the device holds. */
export type Profile = Readonly<{
  email: string;
  saveCount: number;
  visitCount: number;
  memoCount: number;
  /** The municipality that every saved store with an address is in. */
  area: string | null;
}>;

export function profileOf(email: string, saves: readonly MySave[]): Profile {
  const areas = new Set(
    saves.flatMap(({ store }) =>
      store.address === null ? [] : [municipalityOf(store.address)],
    ),
  );
  const [area = null] = areas;
  return {
    email,
    saveCount: saves.length,
    visitCount: saves.reduce((sum, { visitCount }) => sum + visitCount, 0),
    memoCount: saves.filter(({ memo }) => memo !== null).length,
    area: areas.size === 1 ? area : null,
  };
}
