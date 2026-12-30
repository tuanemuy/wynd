"use client";

import { type Ref, useEffect, useEffectEvent, useState } from "react";
import { SearchIcon, SpinnerIcon } from "@/components/ui/icons";
import { MAX_QUERY_LENGTH } from "../schema";

const TYPING_PAUSE_MS = 250;

/**
 * Asks for stores while a name or a link is typed. Give it another `key` to
 * start over with another `initial`.
 */
export function SearchField({
  initial,
  query,
  shown,
  onQuery,
  ref,
}: {
  /** What stands in the field at first. */
  initial: string;
  /** What was asked for last. "" for nothing. */
  query: string;
  /** What the stores that are shown match. `null` for none. */
  shown: string | null;
  onQuery: (query: string) => void;
  ref?: Ref<HTMLInputElement>;
}) {
  const [text, setText] = useState(initial);
  const typed = text.trim();
  const ask = useEffectEvent(onQuery);

  useEffect(() => {
    if (typed === query) return;
    const timer = setTimeout(() => ask(typed), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [typed, query]);

  return (
    <search className="block">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (typed !== query) onQuery(typed);
        }}
        className="flex h-[53px] items-center rounded-control border-field border-dock bg-surface pb-[2.5px] pl-[14.44px] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-dock"
      >
        {typed !== (shown ?? "") ? (
          <SpinnerIcon size={20.85} className="animate-spin" />
        ) : (
          <SearchIcon size={20.85} />
        )}
        <input
          ref={ref}
          type="text"
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="none"
          aria-label="店名・リンクで検索"
          placeholder="店名・リンクで検索"
          maxLength={MAX_QUERY_LENGTH}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="h-full min-w-0 grow bg-transparent px-[11px] text-body outline-none placeholder:text-muted"
        />
      </form>
    </search>
  );
}
