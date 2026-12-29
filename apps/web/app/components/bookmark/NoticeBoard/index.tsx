"use client";

import { useRouter } from "@tanstack/react-router";
import { createContext, type ReactNode, use, useEffect, useState } from "react";
import { NoticeToast } from "../NoticeToast";
import type { Notice } from "../notice";

type ShowNotice = (notice: Notice | null) => void;

const NoticeBoardContext = createContext<ShowNotice | null>(null);

/**
 * Shows the notices that outlive the screen they come from, such as when the
 * store of a page is gone. The next screen takes them away.
 */
export function NoticeBoard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(
    () =>
      router.subscribe("onBeforeNavigate", ({ hrefChanged }) => {
        if (hrefChanged) setNotice(null);
      }),
    [router],
  );

  return (
    <NoticeBoardContext value={setNotice}>
      {children}
      <NoticeToast
        notice={notice}
        onDone={() => setNotice(null)}
        place="overCards"
      />
    </NoticeBoardContext>
  );
}

export function useNoticeBoard(): ShowNotice {
  const show = use(NoticeBoardContext);
  if (!show) throw new Error("There is no notice board around this component");
  return show;
}
