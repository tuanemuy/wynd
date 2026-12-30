import type { PublicStoreView } from "@repo/core/application/store/getPublicStore";
import type { StoreLink } from "@repo/core/domain/store/valueObject";
import type { ReactNode } from "react";
import {
  ChevronIcon,
  FacebookIcon,
  GlobeIcon,
  GoogleMapsIcon,
  type Icon,
  InstagramIcon,
  ThreadsIcon,
  TiktokIcon,
  XIcon,
  YoutubeIcon,
} from "@/components/ui/icons";
import { AccessMap } from "./AccessMap";

export const LINK_DISPLAY: Readonly<
  Record<StoreLink["kind"], Readonly<{ label: string; icon: Icon }>>
> = {
  instagram: { label: "Instagram", icon: InstagramIcon },
  threads: { label: "Threads", icon: ThreadsIcon },
  facebook: { label: "Facebook", icon: FacebookIcon },
  x: { label: "X", icon: XIcon },
  tiktok: { label: "TikTok", icon: TiktokIcon },
  youtube: { label: "YouTube", icon: YoutubeIcon },
  website: { label: "公式サイト", icon: GlobeIcon },
};

/** The links to the outside: the accounts and sites, and how to get there. */
export function StoreLinks({ store }: { store: PublicStoreView }) {
  return (
    <ul aria-label="リンク" className="space-y-2">
      {store.links.map(({ kind, url, handle }) => {
        const { label, icon: LinkIcon } = LINK_DISPLAY[kind];
        return (
          <li key={url}>
            <LinkRow
              href={url}
              label={label}
              detail={
                handle === null ? null : (
                  <span className="font-latin text-control tracking-latin">
                    @{handle}
                  </span>
                )
              }
              icon={<LinkIcon />}
              plain={kind === "website"}
            />
          </li>
        );
      })}
      {store.photoUrl === null ? (
        <li>
          <AccessMap name={store.name} location={store.location} />
        </li>
      ) : null}
      <li>
        <LinkRow
          href={store.googleMapsUrl}
          label="Googleマップで開く"
          detail={store.address}
          icon={<GoogleMapsIcon />}
          plain
        />
      </li>
    </ul>
  );
}

function LinkRow({
  href,
  label,
  detail,
  icon,
  plain,
}: {
  href: string;
  label: string;
  detail: ReactNode;
  icon: ReactNode;
  /** The icon has no colors of its own, so it gets a background. */
  plain: boolean;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`flex items-center gap-3.5 rounded-control bg-surface py-[7px] pr-[19px] pl-[13px] hover:bg-pale active:opacity-70 ${detail === null ? "" : "min-h-[66px]"}`}
    >
      <span
        className={`flex size-[42px] shrink-0 items-center justify-center rounded-12 ${plain ? "bg-canvas" : ""}`}
      >
        {icon}
      </span>
      <span className="min-w-0 grow">
        <span
          className={`block text-body-strong ${plain ? "" : "font-latin font-semibold tracking-latin"}`}
        >
          {label}
        </span>
        {detail === null ? null : (
          <span className="block text-caption text-muted [overflow-wrap:anywhere]">
            {detail}
          </span>
        )}
      </span>
      <ChevronIcon className="text-muted" />
    </a>
  );
}
