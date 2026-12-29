"use client";

import type { RefObject } from "react";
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
  return profile ? (
    <ProfileCard
      profile={profile}
      linkFailed={linkFailed}
      onLoggedOut={() => heading.current?.focus()}
    />
  ) : (
    <LoginForm linkFailed={linkFailed} />
  );
}
