"use client";

import { useRouter } from "@tanstack/react-router";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useEffect,
  useState,
} from "react";
import { NoticeToast } from "../NoticeToast";
import type { Notice } from "../notice";

type Place = ComponentProps<typeof NoticeToast>["place"];
type ShowNotice = (notice: Notice | null, place?: Place) => void;

const NoticeBoardContext = createContext<ShowNotice | null>(null);

/**
 * Shows the notices that outlive the screen they come from, such as when the
 * store of a page is gone. The next screen takes them away.
 */
export function NoticeBoard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [place, setPlace] = useState<Place>();
  const show: ShowNotice = (next, at = "overCards") => {
    setNotice(next);
    setPlace(at);
  };

  useEffect(
    () =>
      router.subscribe("onBeforeNavigate", ({ hrefChanged }) => {
        if (hrefChanged) setNotice(null);
      }),
    [router],
  );

  return (
    <NoticeBoardContext value={show}>
      {children}
      <NoticeToast
        notice={notice}
        onDone={() => setNotice(null)}
        place={place}
      />
    </NoticeBoardContext>
  );
}

export function useNoticeBoard(): ShowNotice {
  const show = use(NoticeBoardContext);
  if (!show) throw new Error("There is no notice board around this component");
  return show;
}
