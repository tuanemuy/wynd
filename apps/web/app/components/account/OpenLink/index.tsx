"use client";

import { useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { LoadingCards } from "@/components/ui/LoadingCard";
import { completeLogin } from "../completeLogin";
import { useOpenRecords } from "../useOpenRecords";

/**
 * Logs in with the link that opened the screen. The screen does it, not the
 * request for it, so that a check of the mail that opens its links leaves them
 * usable. The link is replaced in the history: its token stays nowhere.
 */
export function OpenLink({ token }: { token: string | null }) {
  const [failed, setFailed] = useState(false);
  const isBusy = useRef(false);
  const navigate = useNavigate();
  const openRecords = useOpenRecords();

  const logIn = async () => {
    // Effects run twice in development, and the link works once.
    if (isBusy.current) return;
    isBusy.current = true;
    setFailed(false);
    const outcome = token === null ? "unknown" : await completeLogin(token);
    isBusy.current = false;
    switch (outcome) {
      case "loggedIn":
        return openRecords({ replace: true });
      case "failed":
        return setFailed(true);
      default:
        return navigate({
          to: "/account",
          search: { link: "invalid" },
          replace: true,
        });
    }
  };
  const start = useEffectEvent(() => void logIn());
  useEffect(() => start(), []);

  return failed ? (
    <LoadFailure title="Couldn’t log in" onRetry={logIn} />
  ) : (
    <LoadingCards />
  );
}
