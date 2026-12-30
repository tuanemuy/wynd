"use client";

import { Link, useNavigate } from "@tanstack/react-router";
import type { RefObject } from "react";
import { ShopIcon } from "@/components/ui/icons";
import { OptionRow } from "@/components/ui/OptionRow";
import { LoginForm } from "../LoginForm";
import { ProfileCard } from "../ProfileCard";
import type { Profile } from "../profile";

/** The account of the device, or how to get one. */
export function Account({
  profile,
  linkFailed,
  heading,
}: {
  /** `null` when the device is not logged in. */
  profile: Profile | null;
  /** A link from a mail was opened, and can't be used. */
  linkFailed: boolean;
  /** Takes the focus where the focused control goes away. */
  heading: RefObject<HTMLElement | null>;
}) {
  const navigate = useNavigate();
  return (
    <>
      {profile ? (
        <ProfileCard
          profile={profile}
          linkFailed={linkFailed}
          onLoggedOut={() => heading.current?.focus()}
        />
      ) : (
        <LoginForm linkFailed={linkFailed} />
      )}
      <div className="mt-3">
        <OptionRow
          icon={ShopIcon}
          title="店舗ページを編集"
          caption="オーナーの方はInstagramで本人確認"
          onSelect={() => navigate({ to: "/owner" })}
          look="action"
          tile="small"
        />
      </div>
      <Link
        to="/privacy"
        className="mt-3 flex min-h-11 w-fit items-center text-meta font-normal text-muted hover:underline active:opacity-70"
      >
        プライバシーポリシー
      </Link>
    </>
  );
}
