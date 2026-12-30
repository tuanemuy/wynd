"use client";

import {
  createContext,
  type ReactNode,
  use,
  useOptimistic,
  useState,
} from "react";
import { recordVisitFn, saveStoreFn, unsaveStoreFn } from "../action";
import { MemoRow } from "../MemoRow";
import { MemoSheet, type MemoTarget } from "../MemoSheet";
import { NoticeToast } from "../NoticeToast";
import {
  NOT_RECORDED,
  NOT_SAVABLE,
  SAVED_BEFORE,
  SAVED_WITH_VISIT,
  UNSAVED,
  UNSAVED_ELSEWHERE,
  visited,
} from "../notice";
import { RecordButton } from "../RecordButton";
import {
  needsConfirmation,
  UnsaveDialog,
  type UnsaveTarget,
} from "../UnsaveDialog";
import { useRecords } from "../useRecords";

/** The save of the user, for the page of its store. */
export type MyRecord = Readonly<{ visitCount: number; memo: string | null }>;

const StoreRecordsContext = createContext<Readonly<{
  /** `null` while the store is not saved. */
  record: MyRecord | null;
  busy: boolean;
  onSave: () => void;
  onVisit: () => void;
  onMemo: () => void;
}> | null>(null);

function useStoreRecords() {
  const context = use(StoreRecordsContext);
  if (!context) throw new Error("There is no store around this component");
  return context;
}

const EMPTY: MyRecord = { visitCount: 0, memo: null };

/**
 * Holds what the user keeps about one store and changes it, for the parts of
 * the page inside it.
 */
export function StoreRecords({
  storeId,
  name,
  record: stored,
  children,
}: {
  storeId: string;
  name: string;
  record: MyRecord | null;
  children: ReactNode;
}) {
  const [record, showRecord] = useOptimistic(stored);
  const { change, notice, setNotice, pending } = useRecords();
  const [unsaving, setUnsaving] = useState<UnsaveTarget | null>(null);
  const [writing, setWriting] = useState<MemoTarget | null>(null);
  // The buttons do not move away from the finger with the first save.
  const [openedSaved] = useState(stored !== null);
  const data = { storeId };

  const save = () =>
    change({
      target: storeId,
      optimistic: () => showRecord(EMPTY),
      send: () => saveStoreFn({ data }),
      outcome: (result) => {
        switch (result?.kind) {
          case "Saved":
            return null;
          case "AlreadySaved":
            return SAVED_BEFORE;
          case "NotSavable":
          case "NotFound":
            return NOT_SAVABLE;
          default:
            return NOT_RECORDED;
        }
      },
    });

  const unsave = () =>
    change({
      target: storeId,
      optimistic: () => showRecord(null),
      send: () => unsaveStoreFn({ data }),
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
    });

  const visit = () =>
    change({
      target: storeId,
      optimistic: () =>
        showRecord((shown) => ({
          memo: shown?.memo ?? null,
          visitCount: (shown?.visitCount ?? 0) + 1,
        })),
      send: () => recordVisitFn({ data }),
      outcome: (result) => {
        if (result?.kind !== "Visited") return NOT_RECORDED;
        return result.newlySaved
          ? SAVED_WITH_VISIT
          : visited(result.visitCount ?? (stored?.visitCount ?? 0) + 1);
      },
    });

  const toggleSave = () => {
    if (record === null) save();
    else if (needsConfirmation(record)) {
      setUnsaving({ storeId, name, ...record });
    } else unsave();
  };

  return (
    <StoreRecordsContext
      value={{
        record,
        busy: pending.length > 0,
        onSave: toggleSave,
        onVisit: visit,
        onMemo: () => setWriting({ storeId, name, memo: record?.memo ?? null }),
      }}
    >
      <div data-saved={openedSaved} className="group/page">
        {children}
      </div>
      <UnsaveDialog
        target={unsaving}
        onConfirm={() => {
          setUnsaving(null);
          unsave();
        }}
        onCancel={() => setUnsaving(null)}
      />
      <MemoSheet
        target={writing}
        onClose={() => setWriting(null)}
        onNotice={setNotice}
      />
      <NoticeToast notice={notice} onDone={() => setNotice(null)} />
    </StoreRecordsContext>
  );
}

/** "3回チェックイン", from the first one on. */
export function MyVisitCount() {
  const { record } = useStoreRecords();
  if (!record || record.visitCount === 0) return null;
  return (
    <span className="shrink-0 text-control font-medium">
      {record.visitCount}回チェックイン
    </span>
  );
}

/** Saves the store, records a visit, and keeps the memo. */
export function RecordActions({ name }: { name: string }) {
  const { record, busy, onSave, onVisit, onMemo } = useStoreRecords();
  return (
    <div className="mt-3 group-data-[saved=true]/page:mt-2 space-y-2">
      <div className="flex gap-2">
        <RecordButton
          look={record ? "saved" : "unsaved"}
          name={record ? "保存済み（保存を解除）" : undefined}
          busy={busy}
          onSelect={onSave}
        />
        <RecordButton
          look={record && record.visitCount > 0 ? "visited" : "unvisited"}
          busy={busy}
          onSelect={onVisit}
        />
      </div>
      {record ? (
        <MemoRow memo={record.memo} name={name} onSelect={onMemo} />
      ) : null}
    </div>
  );
}
