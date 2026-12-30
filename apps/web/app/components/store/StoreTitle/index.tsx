import { Link } from "@tanstack/react-router";

/**
 * The look of a card that is a link as a whole through its `StoreTitle`. The
 * corners are up to the card.
 */
export const linkedCardClass =
  "relative bg-surface has-[h2_a:active]:opacity-70 has-[h2_a:focus-visible]:outline-2 has-[h2_a:focus-visible]:outline-offset-2 has-[h2_a:focus-visible]:outline-dock has-[h2_a:hover]:bg-pale";

/** The name of a public store. The link to its page covers the whole card. */
export function StoreTitle({
  id,
  name,
  className,
}: {
  id: string;
  name: string;
  className: string;
}) {
  return (
    <h2 className={`min-w-0 ${className}`}>
      <Link
        to="/stores/$storeId"
        params={{ storeId: id }}
        className="line-clamp-2 outline-none [overflow-wrap:anywhere] after:absolute after:inset-0"
      >
        {name}
      </Link>
    </h2>
  );
}
