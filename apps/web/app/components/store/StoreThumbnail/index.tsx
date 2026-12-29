import type { ComponentProps } from "react";
import { StoreIcon } from "@/components/store/StoreIcon";

/** The photo of the store, or its icon in the same size. */
export function StoreThumbnail({
  photoUrl,
  ...icon
}: { photoUrl: string | null } & Pick<
  ComponentProps<typeof StoreIcon>,
  "category" | "iconUrl"
>) {
  return photoUrl === null ? (
    <StoreIcon {...icon} size="large" />
  ) : (
    <img
      src={photoUrl}
      alt=""
      className="size-20 shrink-0 rounded-12 bg-pale object-cover"
    />
  );
}
