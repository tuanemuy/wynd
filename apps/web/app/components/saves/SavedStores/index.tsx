"use client";

import type { MySave } from "@repo/core/application/bookmark/listMySaves";
import { useLocation } from "@tanstack/react-router";
import { type RefObject, useEffect, useOptimistic, useState } from "react";
import { recordVisitFn, unsaveStoreFn } from "@/components/bookmark/action";
import { MemoSheet, type MemoTarget } from "@/components/bookmark/MemoSheet";
import { NoticeToast } from "@/components/bookmark/NoticeToast";
import {
  NOT_LOCATED,
  NOT_RECORDED,
  type Notice,
  SAVED_WITH_VISIT,
  UNSAVED,
  UNSAVED_ELSEWHERE,
  visited,
} from "@/components/bookmark/notice";
import {
  needsConfirmation,
  UnsaveDialog,
  type UnsaveTarget,
} from "@/components/bookmark/UnsaveDialog";
import { useRecords } from "@/components/bookmark/useRecords";
import type { View } from "@/components/ui/ViewSwitch";
import { type NumberedSave, type ShownSaves, titleOf } from "../display";
import { NoSaves } from "../NoSaves";
import { SavedStoreCard } from "../SavedStoreCard";
import { SavesMap } from "../SavesMap";

type Change = Readonly<{ kind: "visit" | "unsave"; storeId: string }>;

const changed = (
  saves: readonly NumberedSave[],
  { kind, storeId }: Change,
): readonly NumberedSave[] =>
  kind === "unsave"
    ? saves.filter((save) => save.storeId !== storeId)
    : saves.map((save) =>
        save.storeId === storeId
          ? { ...save, visitCount: save.visitCount + 1 }
          : save,
      );

/** The entries of the history that led to a save already. */
const followed = new Set<string>();

/**
 * Leads to the save in the hash of the URL. The router looks for it before the
 * saves are there. Coming back to the entry keeps the place that was left.
 */
function useLinkedSave(saves: readonly NumberedSave[]) {
  const { hash, state } = useLocation();
  const entry = state.__TSR_key ?? "";
  useEffect(() => {
    if (followed.has(entry) || !saves.some(({ storeId }) => storeId === hash)) {
      return;
    }
    followed.add(entry);
    document.getElementById(hash)?.scrollIntoView();
  }, [saves, hash, entry]);
}

/** The saves of the user, on a map or as a list, and what changes them. */
export function SavedStores({
  saves: stored,
  locations,
  view,
  filtered,
  heading,
  onClearFilter,
  onMapFail,
}: ShownSaves & {
  view: View;
  filtered: boolean;
  /** Takes the focus when what had it is gone. */
  heading: RefObject<HTMLElement | null>;
  onClearFilter: () => void;
  onMapFail: () => void;
}) {
  const [saves, showChange] = useOptimistic(stored, changed);
  const { change, notice, setNotice, pending } = useRecords();
  useLinkedSave(stored);
  const [unsaving, setUnsaving] = useState<UnsaveTarget | null>(null);
  const [writing, setWriting] = useState<MemoTarget | null>(null);

  const unsave = (storeId: string) =>
    change({
      target: storeId,
      optimistic: () => showChange({ kind: "unsave", storeId }),
      send: () => unsaveStoreFn({ data: { storeId } }),
      outcome: (result) => {
        switch (result?.kind) {
          case "Unsaved":
            return UNSAVED;
          case "NotSaved":
            return UNSAVED_ELSEWHERE;
          default:
            return NOT_RECORDED;
        }
      },
      onSettled: () => {
        const { activeElement, body } = document;
        if (!activeElement || activeElement === body) heading.current?.focus();
      },
    });

  const visit = (save: NumberedSave) =>
    change({
      target: save.storeId,
      optimistic: () => showChange({ kind: "visit", storeId: save.storeId }),
      send: () => recordVisitFn({ data: { storeId: save.storeId } }),
      outcome: (result): Notice => {
        switch (result?.kind) {
          case "Visited":
            return result.newlySaved
              ? SAVED_WITH_VISIT
              : visited(result.visitCount ?? save.visitCount + 1);
          // Only a store that is no longer saved is refused.
          case "NotSavable":
          case "NotFound":
            return UNSAVED_ELSEWHERE;
          default:
            return {
              message: "チェックインできませんでした",
              action: "retry",
              retry: () => visit(save),
            };
        }
      },
    });

  const actionsOf = (save: NumberedSave) => {
    const { storeId, memo, visitCount } = save;
    const name = titleOf(save.store);
    return {
      save,
      busy: pending.includes(storeId),
      onVisit: () => visit(save),
      onMemo: () => setWriting({ storeId, name, memo }),
      onUnsave: () => {
        if (needsConfirmation(save)) {
          setUnsaving({ storeId, name, memo, visitCount });
        } else unsave(storeId);
      },
    };
  };

  const firstWithPhoto = filtered
    ? undefined
    : saves.find(({ store }) => isLargeCandidate(store));

  const empty = <NoSaves filtered={filtered} onClearFilter={onClearFilter} />;

  return (
    <>
      {saves.length === 0 && !(filtered && view === "map") ? (
        <div className={filtered ? "pt-7" : ""}>{empty}</div>
      ) : view === "map" ? (
        <SavesMap
          saves={saves}
          locations={locations}
          onFail={onMapFail}
          onLocateStart={() => setNotice(null)}
          onLocateFail={() => setNotice(NOT_LOCATED)}
          empty={empty}
        >
          {(save) => (
            <SavedStoreCard
              {...actionsOf(save)}
              large={save === firstWithPhoto}
            />
          )}
        </SavesMap>
      ) : (
        <>
          <ul aria-label="保存したお店" className="space-y-3">
            {saves.map((save) => (
              <li key={save.storeId} id={save.storeId} className="scroll-mt-3">
                <SavedStoreCard
                  {...actionsOf(save)}
                  large={save === firstWithPhoto}
                />
              </li>
            ))}
          </ul>
          {saves.some(({ store }) => hasEnded(store)) ? (
            <p className="mt-3 text-control text-muted">
              公開が終わったお店も、記録は手元に残ります。
            </p>
          ) : null}
        </>
      )}
      <UnsaveDialog
        target={unsaving}
        onConfirm={({ storeId }) => {
          setUnsaving(null);
          unsave(storeId);
        }}
        onCancel={() => setUnsaving(null)}
      />
      <MemoSheet
        target={writing}
        onClose={() => setWriting(null)}
        onNotice={setNotice}
      />
      <NoticeToast
        notice={notice}
        onDone={() => setNotice(null)}
        place="overCards"
      />
    </>
  );
}

const isLargeCandidate = ({ status, photoUrl }: MySave["store"]) =>
  status === "listed" && photoUrl !== null;

const hasEnded = ({ status }: MySave["store"]) =>
  status === "withdrawn" || status === "rejected";
