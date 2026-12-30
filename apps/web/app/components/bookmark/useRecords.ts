"use client";

import {
  startTransition,
  useEffect,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { useReconcile } from "@/presentation/reconcile";
import { useNoticeBoard } from "./NoticeBoard";
import type { Notice } from "./notice";
import { sendRecord } from "./sendRecord";

/**
 * What the screens that change the records of the user share: the target that is
 * being changed takes no second change, and the outcome becomes a notice. The
 * screen owns it, because a record can vanish with the change.
 */
export function useRecords() {
  const reconcile = useReconcile();
  const changing = useRef(new Set<string>());
  const [pending, addPending] = useOptimistic<readonly string[], string>(
    [],
    (targets, target) => [...targets, target],
  );
  const [notice, setNotice] = useState<Notice | null>(null);
  const showElsewhere = useNoticeBoard();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  /** The screen can be gone by now, with the store it was about. */
  const showNotice = (next: Notice | null) =>
    mounted.current ? setNotice(next) : showElsewhere(next);

  const change = <T extends Readonly<{ kind: string }>>({
    target,
    optimistic = () => {},
    send,
    outcome,
    keepsScreen = () => false,
    onSettled = () => {},
  }: {
    target: string;
    /** Shows the change. It is taken back when nothing came of it. */
    optimistic?: () => void;
    send: () => Promise<T>;
    /** `null` stands for a failure on the way. */
    outcome: (result: T | null) => Notice | null;
    /** The screen stays as it is until the person reloads it. */
    keepsScreen?: (result: T) => boolean;
    onSettled?: () => void;
  }) => {
    if (changing.current.has(target)) return;
    changing.current.add(target);
    setNotice(null);
    startTransition(async () => {
      optimistic();
      addPending(target);
      const result = await sendRecord(send).catch((error: unknown) => {
        console.error(error);
        return null;
      });
      if (result !== null && !keepsScreen(result)) await reconcile();
      changing.current.delete(target);
      startTransition(() => {
        showNotice(outcome(result));
        onSettled();
      });
    });
  };

  return {
    change,
    notice,
    setNotice: showNotice,
    /** The targets that are being changed. */
    pending,
  };
}
