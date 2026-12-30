import { Link } from "@tanstack/react-router";
import {
  AccountIcon,
  type Icon,
  MapCurrentIcon,
  MapIcon,
  PlusIcon,
  SaveFilledIcon,
  SaveIcon,
} from "@/components/ui/icons";

type Entry = Readonly<{
  label: string;
  to: "/" | "/saves" | "/account";
  icon: Icon;
  currentIcon: Icon;
}>;

const ENTRIES = {
  explore: {
    label: "周辺",
    to: "/",
    icon: MapIcon,
    currentIcon: MapCurrentIcon,
  },
  saves: {
    label: "保存",
    to: "/saves",
    icon: SaveIcon,
    currentIcon: SaveFilledIcon,
  },
  account: {
    label: "アカウント",
    to: "/account",
    icon: AccountIcon,
    currentIcon: AccountIcon,
  },
} as const satisfies Record<string, Entry>;

export type NavItem = keyof typeof ENTRIES;

const entryClass =
  "flex h-full w-[63px] items-center justify-center rounded-999 hover:bg-selected focus-visible:-outline-offset-4 focus-visible:outline-surface active:opacity-70";

export function Nav({
  current,
  onAdd,
}: {
  current: NavItem;
  /** Opens the save by URL. */
  onAdd: () => void;
}) {
  return (
    <nav
      aria-label="メイン"
      className="pointer-events-none fixed inset-x-0 bottom-nav-bottom z-20 flex justify-center"
    >
      <ul className="pointer-events-auto flex h-nav-height rounded-999 bg-dock px-1">
        <NavEntry item="explore" current={current} />
        <NavEntry item="saves" current={current} />
        <li>
          <button
            type="button"
            aria-label="URLで保存"
            aria-haspopup="dialog"
            onClick={onAdd}
            className={`${entryClass} text-dock-idle`}
          >
            <PlusIcon size={23.915} />
          </button>
        </li>
        <NavEntry item="account" current={current} />
      </ul>
    </nav>
  );
}

function NavEntry({ item, current }: { item: NavItem; current: NavItem }) {
  const entry = ENTRIES[item];
  const isCurrent = item === current;
  const ItemIcon = isCurrent ? entry.currentIcon : entry.icon;
  return (
    <li>
      <Link
        to={entry.to}
        aria-label={entry.label}
        aria-current={isCurrent ? "true" : undefined}
        // On the screen itself, what the URL holds stays.
        search={isCurrent ? (previous) => previous : {}}
        className={`${entryClass} ${isCurrent ? "text-surface" : "text-dock-idle"}`}
      >
        <ItemIcon size={23.915} />
      </Link>
    </li>
  );
}
