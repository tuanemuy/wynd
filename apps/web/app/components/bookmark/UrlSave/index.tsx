"use client";

import { useNavigate, useRouter } from "@tanstack/react-router";
import {
  type ReactNode,
  type Ref,
  startTransition,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { readLastRange } from "@/components/explore/lastRange";
import {
  accountOf,
  isPublic,
  type SavedStore,
  titleOf,
} from "@/components/saves/display";
import { StoreIcon } from "@/components/store/StoreIcon";
import { buttonClass } from "@/components/ui/Button";
import { fieldClass } from "@/components/ui/fieldClass";
import { ClockIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/Sheet";
import { Toast } from "@/components/ui/Toast";
import { isAppServerError } from "@/presentation/errorResponse";
import { useReconcile } from "@/presentation/reconcile";
import { saveStoreByUrlFn } from "../action";
import { useNoticeBoard } from "../NoticeBoard";
import { SAVED_PRIVATELY } from "../notice";
import { sendRecord } from "../sendRecord";

/** Longer than the lookups may take. The save may still have been made. */
const TIMEOUT_MS = 45_000;

const FAILURES = {
  unreachable: "通信できません。入力内容は残っています。",
  refused: "保存できませんでした。入力内容は残っています。",
  tooMany: "続けて保存できません。少し待ってお試しください。",
} as const;

type State =
  | Readonly<{ kind: "input" | "invalid" }>
  | Readonly<{ kind: "failed"; message: string | null }>
  | Readonly<{ kind: "saved"; storeId: string; store: SavedStore }>
  | Readonly<{ kind: "refused"; link: string }>;

/** Saves a store by the URL of its account or site, over the screen. */
export function UrlSave({
  open,
  initialUrl,
  onClose,
}: {
  open: boolean;
  initialUrl: string;
  onClose: () => Promise<unknown>;
}) {
  const [state, setState] = useState<State>({ kind: "input" });
  const [values, setValues] = useState({
    url: initialUrl,
    name: "",
    address: "",
  });
  const [saving, startSaving] = useTransition();
  const urlField = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  const reconcile = useReconcile();
  const navigate = useNavigate();
  const router = useRouter();
  const showNotice = useNoticeBoard();

  const openStore = async (storeId: string, hasPage: boolean) => {
    await onClose();
    if (hasPage) {
      await navigate({ to: "/stores/$storeId", params: { storeId } });
    } else await navigate({ to: "/saves" });
  };
  const openNearby = async () => {
    await onClose();
    if (router.state.location.pathname !== "/") await navigate({ to: "/" });
  };

  /** What comes after an await is no longer part of its transition. */
  const show = (next: State) => startTransition(() => setState(next));

  const send = async () => {
    const data = { ...values, near: readLastRange()?.center ?? null };
    const result = await sendRecord(() =>
      saveStoreByUrlFn({ data, signal: AbortSignal.timeout(TIMEOUT_MS) }),
    ).catch((error: unknown) => {
      console.error(error);
      return {
        kind: isAppServerError(error) ? "Failed" : "Unreachable",
      } as const;
    });
    switch (result.kind) {
      case "Saved":
        await reconcile();
        await openStore(result.storeId, result.isPublic);
        if (!result.isPublic) showNotice(SAVED_PRIVATELY);
        return;
      case "AlreadySaved": {
        const { storeId, isPublic: hasPage, store } = result;
        if (store) return show({ kind: "saved", storeId, store });
        return openStore(storeId, hasPage);
      }
      case "NotSavable":
        return show({ kind: "refused", link: result.link });
      case "InvalidUrl":
        show({ kind: "invalid" });
        return urlField.current?.focus();
      case "TooManyGuests":
      case "TooManyIntakes":
        return show({ kind: "failed", message: FAILURES.tooMany });
      case "Unreachable":
        return show({ kind: "failed", message: FAILURES.unreachable });
      default:
        return show({ kind: "failed", message: FAILURES.refused });
    }
  };
  const submit = () => {
    // Two events can come before the button shows that it is busy.
    if (sending.current || values.url.trim() === "") return;
    sending.current = true;
    startSaving(async () => {
      await send();
      sending.current = false;
    });
  };

  switch (state.kind) {
    case "saved": {
      const { store, storeId } = state;
      const hasPage = isPublic(store);
      return (
        <Sheet open={open} title="すでに保存済みです" onClose={onClose}>
          <Outcome
            store={store}
            label="保存済み"
            name={titleOf(store)}
            link={store.link}
            text="保存した日やメモはそのままです。"
            action={hasPage ? "お店のページを開く" : "保存を見る"}
            onAction={() => openStore(storeId, hasPage)}
          />
        </Sheet>
      );
    }
    case "refused":
      return (
        <Sheet open={open} title="保存できません" onClose={openNearby}>
          <Outcome
            store={null}
            label="掲載終了"
            name={
              values.name.trim() || titleOf({ name: null, link: state.link })
            }
            link={state.link}
            text="掲載が終了したお店は、新しく保存できません。"
            action="周辺に戻る"
            onAction={openNearby}
          />
        </Sheet>
      );
  }

  const invalid = state.kind === "invalid";
  const field = (name: keyof typeof values) => ({
    value: values[name],
    onChange: (value: string) => {
      setValues((previous) => ({ ...previous, [name]: value }));
      if (invalid && name === "url") setState({ kind: "input" });
    },
    readOnly: saving,
  });

  return (
    <Sheet
      open={open}
      title="URLで保存"
      look="form"
      locked={saving}
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="mt-[18px] flex flex-col"
      >
        <Field
          {...field("url")}
          ref={urlField}
          label="お店のSNS・サイトのURL"
          placeholder="https://"
          inputMode="url"
          error={
            invalid ? "お店の公式SNSかサイトのURLを入力してください。" : null
          }
          note="地図や口コミサイトのURLは使えません。"
        />
        <Field
          {...field("name")}
          label="店名（任意）"
          placeholder="お店の名前"
        />
        <Field
          {...field("address")}
          label="住所（任意）"
          placeholder="都道府県・市区町村・番地"
        />
        <button
          type="submit"
          disabled={values.url.trim() === ""}
          aria-busy={saving}
          className={`${buttonClass("primary")} mt-6 gap-3 disabled:pointer-events-none disabled:bg-line disabled:text-muted`}
        >
          {saving ? (
            <>
              <ClockIcon />
              保存中…
            </>
          ) : state.kind === "failed" ? (
            "もう一度保存する"
          ) : (
            "保存する"
          )}
        </button>
      </form>
      <Toast
        message={state.kind === "failed" && !saving ? state.message : null}
        onAction={() => setState({ kind: "failed", message: null })}
        place="overForm"
      />
    </Sheet>
  );
}

function Field({
  ref,
  label,
  value,
  onChange,
  readOnly,
  placeholder,
  inputMode,
  error = null,
  note,
}: {
  ref?: Ref<HTMLInputElement>;
  label: string;
  value: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  placeholder: string;
  inputMode?: "url";
  error?: string | null;
  /** Below the field. The error takes its place. */
  note?: string;
}) {
  const [inputId, noteId] = [useId(), useId()];
  const isUrl = inputMode === "url";
  return (
    <div className={note === undefined ? "h-[99px]" : "h-[121px]"}>
      <label htmlFor={inputId} className="block pl-px text-control">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        type="text"
        inputMode={inputMode}
        autoComplete="off"
        autoCapitalize={isUrl ? "none" : undefined}
        spellCheck={isUrl ? false : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        readOnly={readOnly}
        placeholder={placeholder}
        aria-invalid={error !== null}
        aria-describedby={note === undefined ? undefined : noteId}
        className={`${fieldClass} mt-[9.8px] h-[51.5px] w-full pb-[3px]`}
      />
      {note === undefined ? null : (
        <p
          id={noteId}
          role={error === null ? undefined : "alert"}
          className={`pl-px text-caption ${error === null ? "mt-[7.3px] text-muted" : "mt-[5.3px] text-urgent"}`}
        >
          {error ?? note}
        </p>
      )}
    </div>
  );
}

/** What there is to know of the store when nothing new was saved. */
function Outcome({
  store,
  label,
  name,
  link,
  text,
  action,
  onAction,
}: {
  /** `null` for a store that the user may not see. */
  store: SavedStore | null;
  label: string;
  name: string;
  link: string;
  text: string;
  action: string;
  onAction: () => void;
}): ReactNode {
  const photoUrl = store?.photoUrl ?? null;
  return (
    <div className="mt-4 space-y-4">
      <div className="flex min-h-[104px] items-center gap-3 rounded-16 bg-surface p-3">
        {photoUrl === null ? (
          <StoreIcon
            category={store?.category ?? "other"}
            iconUrl={store?.iconUrl ?? null}
            size="large"
          />
        ) : (
          <img
            src={photoUrl}
            alt=""
            className="size-20 shrink-0 rounded-12 bg-pale object-cover"
          />
        )}
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <p className="text-caption text-muted">{label}</p>
          <p className="mt-1 line-clamp-2 text-section">{name}</p>
          <p className="mt-1 line-clamp-1 text-control text-muted">
            {accountOf(link)}
          </p>
        </div>
      </div>
      <p className="text-body text-muted">{text}</p>
      <button
        type="button"
        onClick={onAction}
        className={buttonClass("primary")}
      >
        {action}
      </button>
    </div>
  );
}
