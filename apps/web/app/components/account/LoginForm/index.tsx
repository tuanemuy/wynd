"use client";

import { loginTokenIn } from "@repo/core/lib/loginUrl";
import { useNavigate } from "@tanstack/react-router";
import {
  type ReactNode,
  startTransition,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { useNoticeBoard } from "@/components/bookmark/NoticeBoard";
import { buttonClass } from "@/components/ui/Button";
import {
  CafeIcon,
  ClockIcon,
  ContactIcon,
  type Icon,
  PersonIcon,
  ShopIcon,
  ShoppingIcon,
} from "@/components/ui/icons";
import { OptionRow } from "@/components/ui/OptionRow";
import { TextField } from "@/components/ui/TextField";
import { useReconcile } from "@/presentation/reconcile";
import { requestLoginLinkFn } from "../action";
import { completeLogin } from "../completeLogin";
import {
  forgetLoginRequest,
  readLoginRequest,
  rememberLoginRequest,
} from "../loginRequest";
import { ALREADY_LOGGED_IN, LOGIN_FAILED } from "../notice";
import { useOpenRecords } from "../useOpenRecords";

const TIMEOUT_MS = 20_000;

const FAILURES = {
  link: {
    title: "Invalid link",
    text: "期限切れか、すでに使用したリンクです。新しいリンクを受け取ってください。",
  },
  mail: {
    title: "Couldn’t send email",
    text: "少し時間をおいてから、もう一度リンクを送ってください。",
  },
} as const;

type State = Readonly<{
  /** Took the place of the other form, and of the control that had the focus. */
  announced?: true;
}> &
  (
    | Readonly<{ kind: "asking"; failure: keyof typeof FAILURES | null }>
    /** `sentTo` is `null` when the link comes from another device or time. */
    | Readonly<{ kind: "pasting"; sentTo: string | null }>
  );

/** Asks for a mail with a login link, and takes the link that it holds. */
export function LoginForm({ linkFailed }: { linkFailed: boolean }) {
  const [state, setState] = useState<State>({
    kind: "asking",
    failure: linkFailed ? "link" : null,
  });
  const [email, setEmail] = useState("");

  // The server can't know it. Before the first paint, so that nothing moves.
  useLayoutEffect(() => {
    const sentTo = readLoginRequest();
    if (sentTo === null) return;
    setEmail(sentTo);
    if (!linkFailed) setState({ kind: "pasting", sentTo });
  }, [linkFailed]);

  /** What comes after an await is no longer part of its transition. */
  const show = (next: State) => startTransition(() => setState(next));

  return state.kind === "asking" ? (
    <RequestLink
      announced={state.announced}
      failure={state.failure}
      email={email}
      onEmail={setEmail}
      onSent={(sentTo) => {
        rememberLoginRequest(sentTo);
        show({ kind: "pasting", sentTo, announced: true });
      }}
      onFailed={() => show({ kind: "asking", failure: "mail" })}
      onPaste={() =>
        setState({ kind: "pasting", sentTo: null, announced: true })
      }
    />
  ) : (
    <PasteLink
      announced={state.announced}
      sentTo={state.sentTo}
      onInvalid={() => {
        forgetLoginRequest();
        show({ kind: "asking", failure: "link", announced: true });
      }}
      onAskAgain={() => {
        forgetLoginRequest();
        setState({ kind: "asking", failure: null, announced: true });
      }}
    />
  );
}

function RequestLink({
  announced,
  failure,
  email,
  onEmail,
  onSent,
  onFailed,
  onPaste,
}: {
  announced: boolean | undefined;
  failure: keyof typeof FAILURES | null;
  email: string;
  onEmail: (email: string) => void;
  onSent: (email: string) => void;
  onFailed: () => void;
  onPaste: () => void;
}) {
  const [isWrong, setIsWrong] = useState(false);
  const [sending, startSending] = useTransition();
  const field = useRef<HTMLInputElement>(null);
  const isBusy = useRef(false);
  const navigate = useNavigate();
  const reconcile = useReconcile();
  const showNotice = useNoticeBoard();

  const send = async () => {
    const { kind } = await requestLoginLinkFn({
      data: { email },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch((error: unknown) => {
      console.error(error);
      return { kind: "Failed" as const };
    });
    switch (kind) {
      case "Sent":
        onSent(email.trim());
        // The link that failed is not what the next visit is about.
        return navigate({ to: "/account", replace: true });
      case "InvalidEmail":
        startTransition(() => setIsWrong(true));
        return field.current?.focus();
      case "AlreadyMember":
        await reconcile();
        return showNotice(ALREADY_LOGGED_IN);
      default:
        return onFailed();
    }
  };
  const submit = () => {
    // Two events can come before the button shows that it is busy.
    if (isBusy.current || email.trim() === "") return;
    isBusy.current = true;
    startSending(async () => {
      await send();
      isBusy.current = false;
    });
  };

  return (
    <>
      {failure ? (
        <Lead
          key={failure}
          icon={PersonIcon}
          title={FAILURES[failure].title}
          announced={announced}
          isAlert
        >
          {FAILURES[failure].text}
        </Lead>
      ) : (
        <section className="rounded-20 bg-surface p-5">
          <div className="grid h-[74px] grid-cols-[130fr_84fr_84fr] gap-1.5">
            {[CafeIcon, ShoppingIcon, ShopIcon].map((TileIcon, index) => (
              <span
                key={TILES[index]}
                className="flex items-center justify-center rounded-12 bg-pale"
              >
                <TileIcon size={24} />
              </span>
            ))}
          </div>
          <LeadText title="Sync your records" announced={announced}>
            メールでログインすると、保存したお店やチェックイン履歴、メモを引き継げます。
          </LeadText>
        </section>
      )}
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="mt-3"
      >
        <TextField
          ref={field}
          label="メールアドレス"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.jp"
          value={email}
          onChange={(value) => {
            onEmail(value);
            setIsWrong(false);
          }}
          readOnly={sending}
          error={isWrong ? "正しいメールアドレスを入力してください。" : null}
          className={fieldBlockClass(isWrong)}
        />
        <SubmitButton
          disabled={email.trim() === ""}
          busyLabel={sending ? "送信中…" : null}
        >
          {failure ? "リンクを送り直す" : "ログイン用のリンクを送る"}
        </SubmitButton>
      </form>
      {sending ? null : (
        <div className="mt-3">
          <OptionRow
            icon={ContactIcon}
            title="ログイン用のリンクを貼り付ける"
            onSelect={onPaste}
            look="short"
          />
        </div>
      )}
    </>
  );
}

function PasteLink({
  announced,
  sentTo,
  onInvalid,
  onAskAgain,
}: {
  announced: boolean | undefined;
  sentTo: string | null;
  onInvalid: () => void;
  onAskAgain: () => void;
}) {
  const [text, setText] = useState("");
  const [isWrong, setIsWrong] = useState(false);
  const [loggingIn, startLogin] = useTransition();
  const field = useRef<HTMLInputElement>(null);
  const isBusy = useRef(false);
  const openRecords = useOpenRecords();
  const showNotice = useNoticeBoard();

  const logIn = async () => {
    const token = loginTokenIn(text, window.location.origin);
    switch (token === null ? "unknown" : await completeLogin(token)) {
      case "loggedIn":
        return openRecords();
      case "invalid":
        return onInvalid();
      case "unknown":
        startTransition(() => setIsWrong(true));
        return field.current?.focus();
      case "failed":
        return showNotice(LOGIN_FAILED);
    }
  };
  const submit = () => {
    if (isBusy.current || text.trim() === "") return;
    isBusy.current = true;
    showNotice(null);
    startLogin(async () => {
      await logIn();
      isBusy.current = false;
    });
  };

  return (
    <>
      <Lead
        icon={ContactIcon}
        title="Check your email"
        announced={announced}
        isTile
      >
        {sentTo === null ? (
          "メールにあるログイン用のリンクをコピーして、下に貼り付けてください。"
        ) : (
          <>
            {sentTo} にリンクを送りました。
            <br />
            メールで開くか、下に貼り付けてください。
          </>
        )}
      </Lead>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="mt-3"
      >
        <TextField
          ref={field}
          label="ログイン用のリンク"
          inputMode="url"
          placeholder="メールのリンクを貼り付け"
          value={text}
          onChange={(value) => {
            setText(value);
            setIsWrong(false);
          }}
          readOnly={loggingIn}
          error={
            isWrong
              ? "メールにあるログイン用のリンクを貼り直してください。"
              : null
          }
          className={fieldBlockClass(isWrong)}
        />
        <SubmitButton
          disabled={text.trim() === ""}
          busyLabel={loggingIn ? "ログイン中…" : null}
        >
          ログイン
        </SubmitButton>
      </form>
      {loggingIn ? null : (
        <button
          type="button"
          onClick={onAskAgain}
          className={`${buttonClass("secondary")} mt-3`}
        >
          リンクを送り直す
        </button>
      )}
    </>
  );
}

const TILES = ["wide", "left", "right"];

/** The field is a little wider than the cards, as in the design. */
const fieldBlockClass = (isWrong: boolean) =>
  `-mr-[10.57px] ${isWrong ? "min-h-[106px]" : "min-h-[83.4px]"}`;

function SubmitButton({
  disabled,
  busyLabel,
  children,
}: {
  disabled: boolean;
  /** `null` while nothing is sent. */
  busyLabel: string | null;
  children: ReactNode;
}) {
  return (
    <button
      type="submit"
      disabled={disabled}
      aria-busy={busyLabel !== null}
      className={`${buttonClass("primary")} mt-3 gap-2 disabled:pointer-events-none disabled:bg-line disabled:text-muted`}
    >
      {busyLabel === null ? (
        children
      ) : (
        <>
          <ClockIcon />
          {busyLabel}
        </>
      )}
    </button>
  );
}

function Lead({
  icon: LeadIcon,
  title,
  announced,
  isTile = false,
  isAlert = false,
  children,
}: {
  icon: Icon;
  title: string;
  announced: boolean | undefined;
  /** The icon stands on a tile instead of a circle, over smaller text. */
  isTile?: boolean;
  isAlert?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      role={isAlert ? "alert" : "status"}
      className="rounded-20 bg-surface p-5"
    >
      <span
        className={`flex items-center justify-center bg-canvas ${isTile ? "size-[49.06px] rounded-12" : "size-[41.7px] rounded-999"}`}
      >
        <LeadIcon />
      </span>
      <LeadText title={title} announced={announced} isSmall={isTile}>
        {children}
      </LeadText>
    </section>
  );
}

function LeadText({
  title,
  announced = false,
  isSmall = false,
  children,
}: {
  /** In English, as the headings of the design. */
  title: string;
  /** Takes the focus to the title. */
  announced?: boolean | undefined;
  isSmall?: boolean;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (announced) heading.current?.focus();
  }, [announced]);

  return (
    <>
      <h2
        ref={heading}
        lang="en"
        tabIndex={announced ? -1 : undefined}
        className="mt-3 font-latin text-section font-medium tracking-latin outline-none"
      >
        {title}
      </h2>
      <p
        className={`mt-3 [line-break:strict] [overflow-wrap:anywhere] ${isSmall ? "text-meta font-normal" : "text-body text-muted"}`}
      >
        {children}
      </p>
    </>
  );
}
