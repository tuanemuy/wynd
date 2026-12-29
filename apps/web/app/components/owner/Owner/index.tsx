"use client";

import { useEffect, useEffectEvent, useOptimistic, useState } from "react";
import { useNoticeBoard } from "@/components/bookmark/NoticeBoard";
import { NoticeToast } from "@/components/bookmark/NoticeToast";
import type { Notice } from "@/components/bookmark/notice";
import { useRecords } from "@/components/bookmark/useRecords";
import {
  isFactsProblem,
  type StoreFacts,
  StoreFactsForm,
} from "@/components/store/StoreFactsForm";
import { useKeptFocus } from "@/components/ui/useKeptFocus";
import { WorkScreen } from "@/components/ui/WorkScreen";
import {
  type OwnedStore,
  type OwnerPage,
  runOwnerCommandFn,
  uploadPhotoFn,
} from "../action";
import { ManagedStore, type StateChange } from "../ManagedStore";
import { type ManagedStoreView, toManaged } from "../managed";
import {
  BACK_TO_START,
  Refusal,
  RegisterCall,
  SignInCall,
  TellAdmin,
  VerificationScreen,
  VerifyCall,
} from "../OwnerVerification";
import {
  keepsScreen,
  NOT_AN_IMAGE,
  noticeOf,
  type OutcomeKind,
  SESSION_ENDED,
} from "../outcome";
import { PreviewPhoto } from "../PreviewPhoto";
import type { OwnerCommand } from "../schema";
import type { OwnerTask, SignInFailure } from "../search";

const NOT_VERIFIED: Notice = {
  message: "本人確認できませんでした。もう一度お試しください。",
  action: "close",
};

type Moves = Readonly<{
  onTask: (task: OwnerTask) => void;
  /** Goes back from a step. */
  onLeave: () => void;
  /** Goes to the first screen, without what led here. */
  onReopen: () => void;
}>;

/** The work of an owner on their store, from the sign-in on. */
export function Owner({
  page,
  failed,
  task,
  appUrl,
  onTold,
  ...moves
}: {
  page: OwnerPage;
  failed: SignInFailure | null;
  /** The step of the work that is open. `null` for the store itself. */
  task: OwnerTask | null;
  appUrl: string;
  /** `failed` was a conflict, which is told once. */
  onTold: () => void;
} & Moves) {
  const [conflicted, setConflicted] = useState(
    failed === "conflict" && page.kind === "Claimable",
  );
  const forget = useEffectEvent(onTold);
  useEffect(() => {
    if (failed === "conflict") forget();
  }, [failed]);
  useKeptFocus(page.kind);

  if (failed !== null && failed !== "conflict") {
    return (
      <VerificationScreen
        handle={page.kind === "SignedOut" ? null : page.handle}
      >
        <Refusal reason={failed} />
      </VerificationScreen>
    );
  }
  switch (page.kind) {
    case "SignedOut":
      return (
        <VerificationScreen>
          <SignInCall store={page.store} />
        </VerificationScreen>
      );
    case "NotClaimable":
      return (
        <VerificationScreen handle={page.handle}>
          <Refusal reason="taken">
            <TellAdmin storeId={page.storeId} />
          </Refusal>
        </VerificationScreen>
      );
    case "Claimable":
      return (
        <Verification
          page={page}
          conflicted={conflicted}
          onTold={() => setConflicted(false)}
          {...moves}
        />
      );
    case "Unregistered":
      return <Registering page={page} task={task} {...moves} />;
    case "Owned":
      return (
        <Management
          store={toManaged(page.store)}
          handle={page.handle}
          task={task}
          appUrl={appUrl}
          {...moves}
        />
      );
  }
}

/** The only thing that an owner changes. */
const TARGET = "store";

/** Sends the commands of an owner, one at a time. */
function useCommands(
  onReopen: () => void,
  /** What the screen shows, besides the notices. */
  shown = "",
) {
  const { change, notice, setNotice, pending } = useRecords();
  const showElsewhere = useNoticeBoard();
  useKeptFocus([shown, notice === null].join());
  const run = <K extends OutcomeKind>({
    onOutcome = () => {},
    ...sending
  }: {
    send: () => Promise<Readonly<{ kind: K }>>;
    optimistic?: () => void;
    onSettled?: () => void;
    onOutcome?: (kind: K) => void;
  }) =>
    change({
      ...sending,
      target: TARGET,
      keepsScreen: ({ kind }) => keepsScreen(kind),
      outcome: (result) => {
        if (result) onOutcome(result.kind);
        // Another screen takes the place of this one.
        if (result?.kind === "SignedOut")
          showElsewhere(SESSION_ENDED, "higher");
        return noticeOf(result?.kind ?? null, onReopen);
      },
    });
  const notices = (
    <NoticeToast
      notice={notice}
      onDone={() => setNotice(null)}
      place="higher"
    />
  );
  return {
    run,
    runCommand: (
      command: OwnerCommand,
      options: Omit<Parameters<typeof run<OutcomeKind>>[0], "send"> = {},
    ) =>
      run<OutcomeKind>({
        ...options,
        send: () => runOwnerCommandFn({ data: command }),
      }),
    busy: pending.length > 0,
    setNotice,
    notices,
  };
}

function Verification({
  page: { handle, store },
  conflicted,
  onTold,
  onReopen,
}: {
  page: Extract<OwnerPage, { kind: "Claimable" }>;
  /** The verification right after the sign-in met another change. */
  conflicted: boolean;
  onTold: () => void;
} & Moves) {
  const { runCommand, busy, notices } = useCommands(onReopen);
  return (
    <VerificationScreen handle={handle}>
      <VerifyCall
        handle={handle}
        store={store}
        busy={busy}
        onVerify={() => {
          onTold();
          runCommand({ action: "verify" });
        }}
      />
      {conflicted ? (
        <NoticeToast notice={NOT_VERIFIED} onDone={onTold} place="higher" />
      ) : (
        notices
      )}
    </VerificationScreen>
  );
}

const sourceOf = (handle: string) => `Instagram · @${handle}`;

function Registering({
  page: { handle, registration },
  task,
  onTask,
  onLeave,
  onReopen,
}: {
  page: Extract<OwnerPage, { kind: "Unregistered" }>;
  task: OwnerTask | null;
} & Moves) {
  const { runCommand, busy, notices } = useCommands(onReopen, `${task}`);
  if (task !== "register") {
    return (
      <VerificationScreen handle={handle}>
        <RegisterCall
          handle={handle}
          registration={registration}
          onOpen={() => onTask("register")}
        />
      </VerificationScreen>
    );
  }
  return (
    <WorkScreen title="Add a place" back={BACK_TO_START}>
      <StoreFactsForm
        // Starts anew with what someone else changed.
        key={[
          registration.name,
          registration.address,
          registration.category,
        ].join("\n")}
        known={registration}
        source={sourceOf(handle)}
        submitLabel="登録する"
        busy={busy}
        onSubmit={(facts, refuse) =>
          runCommand(
            { action: "register", facts },
            {
              onOutcome: (kind) => {
                if (isFactsProblem(kind)) refuse(kind);
                if (kind === "Registered" || kind === "AlreadyOwned") onLeave();
              },
            },
          )
        }
        onCancel={onLeave}
      />
      {notices}
    </WorkScreen>
  );
}

/** What a change shows before the server answers. */
const SHOWN_STATES: Partial<
  Readonly<Record<StateChange, ManagedStoreView["state"]>>
> = { close: "closed", reopen: "listed", withdraw: "withdrawn" };

function Management({
  store,
  handle,
  task,
  appUrl,
  onTask,
  onLeave,
  onReopen,
}: {
  store: ManagedStoreView;
  handle: string;
  task: OwnerTask | null;
  appUrl: string;
} & Moves) {
  const [shown, show] = useOptimistic(
    store,
    (
      current,
      patch: Partial<Pick<OwnedStore, "photoUrl">> &
        Partial<Pick<ManagedStoreView, "state">>,
    ) => ({
      ...current,
      ...patch,
    }),
  );
  const { run, runCommand, busy, setNotice, notices } = useCommands(
    onReopen,
    [task, shown.state, store.version, shown.photoUrl].join(),
  );
  const opened = { storeId: store.id, version: store.version };
  const openTask = (next: OwnerTask) => {
    setNotice(null);
    onTask(next);
  };

  if (task === "edit") {
    const save = (
      facts: StoreFacts,
      refuse: Parameters<Parameters<typeof StoreFactsForm>[0]["onSubmit"]>[1],
    ) =>
      runCommand(
        { ...opened, action: "edit", facts },
        {
          onOutcome: (kind) => {
            if (isFactsProblem(kind)) refuse(kind);
            if (kind === "Updated") onLeave();
          },
        },
      );
    return (
      <WorkScreen
        title="Edit details"
        storeName={store.name}
        back={BACK_TO_START}
      >
        <StoreFactsForm
          // Starts anew with what someone else changed.
          key={store.version}
          known={store}
          source={sourceOf(handle)}
          submitLabel="保存する"
          busy={busy}
          onSubmit={save}
          onCancel={onLeave}
        />
        {notices}
      </WorkScreen>
    );
  }
  if (task === "photo") {
    const upload = (photo: Blob) => {
      const url = URL.createObjectURL(photo);
      const form = new FormData();
      form.set("storeId", store.id);
      form.set("version", String(store.version));
      form.set("photo", photo);
      run({
        optimistic: () => show({ photoUrl: url }),
        send: () => uploadPhotoFn({ data: form }),
        onSettled: () => URL.revokeObjectURL(url),
      });
    };
    return (
      <WorkScreen
        title="Preview photo"
        storeName={store.name}
        back={BACK_TO_START}
      >
        <PreviewPhoto
          store={shown}
          busy={busy}
          onChoose={upload}
          onUnreadable={() => setNotice(NOT_AN_IMAGE)}
          onRemove={() =>
            runCommand(
              { ...opened, action: "removePhoto" },
              { optimistic: () => show({ photoUrl: null }) },
            )
          }
        />
        {notices}
      </WorkScreen>
    );
  }
  return (
    <ManagedStore
      store={shown}
      handle={handle}
      busy={busy}
      appUrl={appUrl}
      onTask={openTask}
      onChange={(action) =>
        runCommand(
          { ...opened, action },
          {
            optimistic: () => {
              const state = SHOWN_STATES[action];
              if (state) show({ state });
            },
          },
        )
      }
    >
      {notices}
    </ManagedStore>
  );
}
