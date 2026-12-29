import { Link } from "@tanstack/react-router";
import {
  BookmarkFilledIcon,
  BookmarkIcon,
  type Icon,
  MapFilledIcon,
  MapIcon,
} from "@/components/ui/icons";

type Entry = Readonly<{
  label: string;
  to: "/" | "/saves";
  icon: Icon;
  currentIcon: Icon;
}>;

const ENTRIES = {
  explore: {
    label: "周辺",
    to: "/",
    icon: MapIcon,
    currentIcon: MapFilledIcon,
  },
  saves: {
    label: "保存",
    to: "/saves",
    icon: BookmarkIcon,
    currentIcon: BookmarkFilledIcon,
  },
} as const satisfies Record<string, Entry>;

export type NavItem = keyof typeof ENTRIES;

export function Nav({ current }: { current: NavItem }) {
  return (
    <nav
      aria-label="メイン"
      className="pointer-events-none fixed inset-x-0 bottom-nav-bottom z-20 flex justify-center"
    >
      <ul className="pointer-events-auto flex h-nav-height rounded-999 bg-dock px-1 shadow-raised">
        {Object.entries(ENTRIES).map(([item, entry]) => {
          const isCurrent = item === current;
          const ItemIcon = isCurrent ? entry.currentIcon : entry.icon;
          return (
            <li key={item}>
              <Link
                to={entry.to}
                aria-label={entry.label}
                aria-current={isCurrent ? "true" : undefined}
                // On the screen itself, what the URL holds stays.
                search={isCurrent ? (previous) => previous : {}}
                className={`flex h-full w-[63px] items-center justify-center rounded-999 hover:bg-selected focus-visible:-outline-offset-4 focus-visible:outline-surface active:opacity-70 ${isCurrent ? "text-surface" : "text-dock-idle"}`}
              >
                <ItemIcon size={24} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
