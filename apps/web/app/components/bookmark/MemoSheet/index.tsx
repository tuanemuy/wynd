"use client";

import { startTransition, useActionState, useId, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { fieldClass } from "@/components/ui/fieldClass";
import { Sheet } from "@/components/ui/Sheet";
import { useReconcile } from "@/presentation/reconcile";
import { setMemoFn } from "../action";
import { MEMO_REMOVED, type Notice, UNSAVED_ELSEWHERE } from "../notice";
import { sendRecord } from "../sendRecord";

export type MemoTarget = Readonly<{
  storeId: string;
  name: string;
  memo: string | null;
}>;

const LINE_BREAK = /[\n\v\f\r\u0085\u2028\u2029]/;
/** Shows a line break in the one line of a memo, for the user to take out. */
const LINE_BREAK_MARK = "↵";

/** Writes the memo of a save. It stays open until the memo is kept. */
export function MemoSheet({
  target,
  onClose,
  onNotice,
}: {
  /** `null` while no memo is written. */
  target: MemoTarget | null;
  onClose: () => void;
  onNotice: (notice: Notice | null) => void;
}) {
  return (
    <Sheet open={target !== null} title="メモを編集" onClose={onClose}>
      {target ? (
        <MemoForm target={target} onClose={onClose} onNotice={onNotice} />
      ) : null}
    </Sheet>
  );
}

function MemoForm({
  target: { storeId, name, memo },
  onClose,
  onNotice,
}: {
  target: MemoTarget;
  onClose: () => void;
  onNotice: (notice: Notice | null) => void;
}) {
  const reconcile = useReconcile();
  const [text, setText] = useState(memo ?? "");
  const [inputId, errorId] = [useId(), useId()];

  const submit = async (_: string | null, next: string) => {
    const result = await sendRecord(() =>
      setMemoFn({ data: { storeId, memo: next } }),
    ).catch((error: unknown) => {
      console.error(error);
      return null;
    });
    switch (result?.kind) {
      case "InvalidMemo":
        return LINE_BREAK.test(next.trim())
          ? "改行を削除して、1行で入力してください。"
          : "100文字以内で入力してください。";
      case "Updated":
      case "NotSaved": {
        await reconcile();
        const removed = memo !== null && next.trim() === "";
        startTransition(() => {
          onClose();
          onNotice(
            result.kind === "NotSaved"
              ? UNSAVED_ELSEWHERE
              : removed
                ? MEMO_REMOVED
                : null,
          );
        });
        return null;
      }
      default:
        return "メモを保存できませんでした。もう一度お試しください。";
    }
  };
  const [message, dispatch, isPending] = useActionState(submit, null);

  const submitText = (next: string) => {
    if (!isPending)
      startTransition(() => dispatch(next.replaceAll(LINE_BREAK_MARK, "\n")));
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submitText(text);
      }}
      className="mt-4"
    >
      <label htmlFor={inputId} className="block text-control">
        {name}
      </label>
      {/* An input would drop the line breaks of a pasted text unseen. */}
      <textarea
        id={inputId}
        rows={1}
        value={text}
        onChange={({ target }) => {
          const marked = target.value.replaceAll("\n", LINE_BREAK_MARK);
          if (marked !== target.value) {
            const caret = target.selectionEnd;
            target.value = marked;
            target.setSelectionRange(caret, caret);
          }
          setText(marked);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey) return;
          if (event.nativeEvent.isComposing) return;
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }}
        enterKeyHint="done"
        aria-invalid={message !== null}
        aria-describedby={message === null ? undefined : errorId}
        className={`${fieldClass} mt-[9.8px] -mr-2.5 field-sizing-content max-h-40 min-h-[51.5px] w-[calc(100%+10px)] resize-none py-[13.8px]`}
      />
      <p
        id={errorId}
        role="alert"
        className="mt-[5.3px] text-caption text-urgent empty:hidden"
      >
        {message}
      </p>
      <div className="mt-[19.7px] flex gap-2">
        {memo === null ? null : (
          <button
            type="button"
            aria-busy={isPending}
            onClick={() => submitText("")}
            className={buttonClass("secondary")}
          >
            メモを消す
          </button>
        )}
        <button
          type="submit"
          aria-busy={isPending}
          className={buttonClass("primary")}
        >
          保存する
        </button>
      </div>
    </form>
  );
}
