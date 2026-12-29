import { type ComponentProps, useId } from "react";
import { fieldClass } from "@/components/ui/fieldClass";

/** A field of one line, with its label and what there is to say about it. */
export function TextField({
  label,
  value,
  onChange,
  error = null,
  note,
  className,
  ...input
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  /** Below the field. The error takes its place. */
  note?: string;
  className?: string;
} & Pick<
  ComponentProps<"input">,
  "ref" | "type" | "inputMode" | "autoComplete" | "placeholder" | "readOnly"
>) {
  const [inputId, noteId] = [useId(), useId()];
  const isWritten = input.inputMode === undefined;
  const message = error ?? note;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="block pl-px text-control">
        {label}
      </label>
      <input
        type="text"
        autoComplete="off"
        autoCapitalize={isWritten ? undefined : "none"}
        spellCheck={isWritten ? undefined : false}
        {...input}
        id={inputId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error !== null}
        aria-describedby={message === undefined ? undefined : noteId}
        className={`${fieldClass} mt-[9.8px] h-[51.5px] w-full pb-[3px]`}
      />
      {message === undefined ? null : (
        <p
          id={noteId}
          role={error === null ? undefined : "alert"}
          className={`pl-px text-caption ${error === null ? "mt-[7.3px] text-muted" : "mt-[5.3px] text-urgent"}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
