"use client";

import type { SearchDestinationsResult } from "@repo/core/application/store/searchDestinations";
import { placeNameOf } from "@repo/core/area";
import type { StoreId } from "@repo/core/domain/shared/id";
import type { Category } from "@repo/core/domain/store/valueObject";
import { type ReactNode, useEffect, useEffectEvent, useState } from "react";
import { summaryOf } from "@/components/store/category";
import { buttonClass } from "@/components/ui/Button";
import {
  CloseIcon,
  LocationIcon,
  SearchIcon,
  ShopIcon,
  SpinnerIcon,
} from "@/components/ui/icons";
import { LoadFailure } from "@/components/ui/LoadFailure";
import { OptionRow } from "@/components/ui/OptionRow";
import { ResultCard } from "@/components/ui/ResultCard";
import { useModal } from "@/components/ui/useModal";
import type { Location } from "../range";
import { MAX_QUERY_LENGTH } from "../schema";

const TYPING_PAUSE_MS = 250;

export type Destination = Readonly<{
  name: string;
  location: Location;
  /** Of what is to be shown around the location. Absent for a store. */
  radiusMeters?: number;
  store?: Readonly<{ id: StoreId; category: Category }>;
}>;

type Props = Readonly<{
  search: (query: string) => Promise<SearchDestinationsResult>;
  onChoose: (destination: Destination) => void;
  onClose: () => void;
}>;

/** Searches for a place to move the range to. Leaving it changes nothing. */
export function SearchPanel({ open, ...props }: Props & { open: boolean }) {
  const modal = useModal(open, props.onClose);
  return (
    <dialog
      {...modal}
      aria-label="場所を検索"
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-canvas text-ink"
    >
      {open ? <Search {...props} /> : null}
    </dialog>
  );
}

type Answer = Readonly<{
  query: string;
  attempt: number;
  /** `null` for a search that failed. */
  found: SearchDestinationsResult | null;
}>;

function Search({ search, onChoose, onClose }: Props) {
  const [text, setText] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const query = text.trim();
  const find = useEffectEvent(search);

  useEffect(() => {
    if (query === "") return;
    let active = true;
    const answerWith = (found: Answer["found"]) => {
      if (active) setAnswer({ query, attempt, found });
    };
    const timer = setTimeout(() => {
      find(query).then(answerWith, () => answerWith(null));
    }, TYPING_PAUSE_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, attempt]);

  const pending =
    query !== "" && (answer?.query !== query || answer.attempt !== attempt);
  const clear = () => setText("");

  return (
    <search className="mx-auto block w-full max-w-[480px] px-5 pt-[15px] pb-sheet-bottom">
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          // The candidates are already there. This puts the keyboard away.
          event.preventDefault();
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
        }}
      >
        <div className="flex h-[53px] min-w-0 grow items-center rounded-control border-field border-muted bg-surface pr-[6.5px] pb-[2.5px] pl-[14.44px] focus-within:border-dock">
          {pending ? (
            <SpinnerIcon size={20.85} className="animate-spin" />
          ) : (
            <SearchIcon size={20.85} />
          )}
          <input
            // biome-ignore lint/a11y/noAutofocus: the panel is opened to type
            autoFocus
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            aria-label="地名・駅名・店名"
            placeholder="地名・駅名・店名"
            maxLength={MAX_QUERY_LENGTH}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="h-full min-w-0 grow bg-transparent pl-[11px] text-body outline-none placeholder:text-muted"
          />
          {text === "" ? null : (
            <button
              type="button"
              aria-label="入力を消す"
              onClick={clear}
              className="flex size-11 shrink-0 items-center justify-center rounded-12 hover:bg-pale active:opacity-70"
            >
              <CloseIcon size={18} />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-12 w-[78px] shrink-0 rounded-12 text-control hover:bg-pale active:opacity-70"
        >
          キャンセル
        </button>
      </form>
      <div aria-live="polite" aria-busy={pending} className="mt-3">
        {query === "" || answer === null ? null : answer.found ? (
          <Candidates
            found={answer.found}
            onChoose={onChoose}
            onClear={clear}
          />
        ) : pending ? null : (
          <LoadFailure onRetry={() => setAttempt(attempt + 1)} />
        )}
      </div>
    </search>
  );
}

const KIND_LABELS = {
  prefecture: "地名",
  municipality: "地名",
  area: "地名",
  station: "駅",
} as const;

function Candidates({
  found: { locations, stores },
  onChoose,
  onClear,
}: {
  found: SearchDestinationsResult;
  onChoose: (destination: Destination) => void;
  onClear: () => void;
}) {
  const found = locations.kind === "Found" ? locations.candidates : null;
  return (
    <>
      {found ? null : (
        <p className="mb-3 text-control text-muted">
          地名・駅名を検索できません。店名の候補を表示します。
        </p>
      )}
      {found?.length || stores.length > 0 ? null : (
        <ResultCard
          title="No results"
          action={
            <button
              type="button"
              onClick={onClear}
              className={buttonClass("primary")}
            >
              入力を消す
            </button>
          }
        >
          別の地名・駅名・店名で検索してください。
        </ResultCard>
      )}
      {found?.length ? (
        <Section title="Areas & stations">
          {found.map(({ kind, label, area, location, radiusMeters }, index) => (
            // The same name can stand for several places.
            // biome-ignore lint/suspicious/noArrayIndexKey: the rows have no state
            <li key={index}>
              <OptionRow
                icon={LocationIcon}
                title={label}
                caption={[KIND_LABELS[kind], area].filter(Boolean).join(" · ")}
                onSelect={() =>
                  onChoose({ name: label, location, radiusMeters })
                }
              />
            </li>
          ))}
        </Section>
      ) : null}
      {stores.length > 0 ? (
        <Section title="Shops" look={found ? "titled" : "plain"}>
          {stores.map(({ id, name, category, address, location }) => (
            <li key={id}>
              <OptionRow
                icon={ShopIcon}
                title={name}
                caption={summaryOf(category, placeNameOf(address))}
                onSelect={() =>
                  onChoose({ name, location, store: { id, category } })
                }
              />
            </li>
          ))}
        </Section>
      ) : null}
    </>
  );
}

/** `plain` is for the one section that is left without the places. */
const SECTION_LOOKS = {
  titled: {
    title: "pt-[3px] mb-2.5 px-1 text-body-strong font-semibold",
    list: "",
  },
  plain: { title: "mb-3 text-control font-medium", list: "*:*:min-h-[70px]" },
} as const;

function Section({
  title,
  look = "titled",
  children,
}: {
  title: string;
  look?: keyof typeof SECTION_LOOKS;
  children: ReactNode;
}) {
  return (
    <section className="[&+&]:mt-[14px] [&+&>h2]:pt-0 [&+&>h2]:mb-[7px]">
      <h2
        lang="en"
        className={`font-latin tracking-latin text-muted ${SECTION_LOOKS[look].title}`}
      >
        {title}
      </h2>
      <ul className={`space-y-2 ${SECTION_LOOKS[look].list}`}>{children}</ul>
    </section>
  );
}
