"use client";

import {
  type Category,
  STORE_NAME_MAX_LENGTH,
} from "@repo/core/domain/store/valueObject";
import { useId, useRef, useState } from "react";
import { LocationDot } from "@/components/explore/LocationDot";
import { MapPreview } from "@/components/explore/MapPreview";
import { type Location, rangeOver } from "@/components/explore/range";
import { PinLabel, PinShape } from "@/components/explore/StorePins";
import {
  CategoryRow,
  DISPLAYED_CATEGORIES,
} from "@/components/store/CategoryRow";
import { CATEGORY_DISPLAY } from "@/components/store/category";
import { buttonClass } from "@/components/ui/Button";
import { ChevronIcon, ShopIcon } from "@/components/ui/icons";
import { optionRowClass, RowTile } from "@/components/ui/OptionRow";
import { Sheet } from "@/components/ui/Sheet";
import { TextField } from "@/components/ui/TextField";

export type StoreFacts = Readonly<{
  name: string;
  address: string;
  category: Category;
}>;

const PROBLEMS = {
  InvalidName: `店名は${STORE_NAME_MAX_LENGTH}文字以内の1行で入力してください。`,
  InvalidAddress: "住所を1行で入力してください。",
  AddressNotFound: "住所が見つかりません。番地まで入力してください。",
  DirectoryUnavailable: "位置を確認できません。時間をおいてお試しください。",
} as const;
/** Why the server did not take the facts. */
export type FactsProblem = keyof typeof PROBLEMS;

export const isFactsProblem = (kind: string): kind is FactsProblem =>
  Object.hasOwn(PROBLEMS, kind);

type Errors = Readonly<{
  name?: string;
  address?: string;
  category?: string;
  /** The same facts may do later. */
  retry?: boolean;
}>;

const missingIn = ({
  name,
  address,
  category,
}: Readonly<{
  name: string;
  address: string;
  category: Category | null;
}>): Errors => ({
  ...(name.trim() === "" ? { name: "店名を入力してください。" } : {}),
  ...(address.trim() === "" ? { address: PROBLEMS.AddressNotFound } : {}),
  ...(category === null ? { category: "登録にはカテゴリーが必要です。" } : {}),
});

/** Where a store is and what it is, typed over what is known of it. */
export function StoreFactsForm({
  known,
  source,
  submitLabel,
  checked = false,
  busy,
  onSubmit,
  onCancel,
}: {
  known: Readonly<{
    name: string | null;
    address: string | null;
    /** `null` while someone has to choose it. */
    category: Category | null;
    location: Location | null;
  }>;
  /** Where what is known comes from. */
  source?: string;
  submitLabel: string;
  /** Tells what is missing before anything is sent. */
  checked?: boolean;
  busy: boolean;
  onSubmit: (
    facts: StoreFacts,
    /** Tells the form what the server found. */
    refuse: (problem: FactsProblem) => void,
  ) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(known.name ?? "");
  const [address, setAddress] = useState(known.address ?? "");
  const [category, setCategory] = useState(known.category);
  const [found, setFound] = useState<Errors | null>(null);
  // `checked` can turn true after the form is there.
  const errors =
    found ?? (checked ? missingIn({ name, address, category }) : {});
  const forget = (...fields: readonly (keyof Errors)[]) =>
    setFound(
      Object.fromEntries(
        Object.entries(errors).filter(
          ([field]) => !fields.includes(field as keyof Errors),
        ),
      ),
    );
  const [choosing, setChoosing] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const addressField = useRef<HTMLInputElement>(null);
  const categoryButton = useRef<HTMLButtonElement>(null);
  const [categoryId, categoryErrorId] = [useId(), useId()];

  const show = (next: Errors) => {
    setFound(next);
    const field = next.name
      ? nameField
      : next.address
        ? addressField
        : next.category
          ? categoryButton
          : null;
    field?.current?.focus();
  };

  const submit = () => {
    if (busy) return;
    const missing = missingIn({ name, address, category });
    show(missing);
    if (category === null || Object.keys(missing).length > 0) return;
    onSubmit({ name, address, category }, (problem) =>
      show({
        [problem === "InvalidName" ? "name" : "address"]: PROBLEMS[problem],
        retry: problem === "DirectoryUnavailable",
      }),
    );
  };

  const CategoryIcon =
    category === null ? ShopIcon : CATEGORY_DISPLAY[category].icon;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {source === undefined ? (
        <p className="text-meta font-normal">
          公式SNSと照らし合わせて確認してください。
        </p>
      ) : (
        <p className="text-meta font-normal [overflow-wrap:anywhere] [word-spacing:2.5px]">
          {source}
        </p>
      )}
      <TextField
        ref={nameField}
        className="mt-4 -mr-2.5"
        label="店名"
        placeholder="お店の名前"
        value={name}
        onChange={(value) => {
          setName(value);
          forget("name");
        }}
        readOnly={busy}
        error={errors.name ?? null}
      />
      <TextField
        ref={addressField}
        className="mt-[20px] -mr-2.5"
        label="住所"
        placeholder="都道府県・市区町村・番地"
        value={address}
        onChange={(value) => {
          setAddress(value);
          forget("address", "retry");
        }}
        readOnly={busy}
        error={errors.address ?? null}
      />
      {known.location === null || errors.address ? (
        <div className="h-[5px]" />
      ) : (
        <div className="mt-[19.7px]">
          <MapPreview range={rangeOver([known.location])}>
            {/* The place of what is being typed is not known yet. */}
            {address.trim() !== known.address ? null : name.trim() === "" ? (
              <span className="absolute inset-0 flex items-center justify-center">
                <LocationDot />
              </span>
            ) : (
              <span className="absolute bottom-1/2 left-1/2 flex h-11 -translate-x-1/2 justify-center text-pin whitespace-nowrap">
                <PinShape selected>
                  <PinLabel number={1} name={name.trim()} />
                </PinShape>
              </span>
            )}
          </MapPreview>
        </div>
      )}
      <p id={categoryId} className="mt-4 text-control text-muted">
        カテゴリー
      </p>
      <button
        ref={categoryButton}
        type="button"
        aria-haspopup="dialog"
        aria-describedby={
          errors.category ? `${categoryId} ${categoryErrorId}` : categoryId
        }
        onClick={() => {
          if (!busy) setChoosing(true);
        }}
        className={`${optionRowClass("short")} mt-4`}
      >
        <RowTile plain={category !== null}>
          {category === null ? (
            <CategoryIcon size={20} />
          ) : (
            <span className="flex size-[38px] items-center justify-center rounded-12 bg-pale">
              <CategoryIcon size={20} />
            </span>
          )}
        </RowTile>
        <span className="grow text-body-strong">
          {category === null
            ? "カテゴリーを選択"
            : CATEGORY_DISPLAY[category].label}
        </span>
        <ChevronIcon className="text-muted" />
      </button>
      {errors.category ? (
        <p
          id={categoryErrorId}
          role="alert"
          className="mt-4 text-caption text-urgent"
        >
          {errors.category}
        </p>
      ) : null}
      <div className="mt-9 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCancel}
          className={buttonClass("secondary")}
        >
          キャンセル
        </button>
        <button
          type="submit"
          aria-busy={busy}
          className={`${buttonClass("primary")} aria-busy:opacity-70`}
        >
          {errors.retry ? "もう一度試す" : submitLabel}
        </button>
      </div>
      <Sheet
        open={choosing}
        title="カテゴリー"
        look="round"
        onClose={() => setChoosing(false)}
      >
        <p className="mt-0.5 ml-px text-meta font-normal text-muted">
          1つ選んでください
        </p>
        <ul className="mt-[17.6px] rounded-20 bg-surface">
          {DISPLAYED_CATEGORIES.map((option) => (
            <li key={option}>
              <CategoryRow
                category={option}
                type="radio"
                name={categoryId}
                checked={option === category}
                onChange={() => {
                  setCategory(option);
                  forget("category");
                }}
              />
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setChoosing(false)}
          className={`${buttonClass("primary")} mt-4`}
        >
          決定
        </button>
      </Sheet>
    </form>
  );
}
