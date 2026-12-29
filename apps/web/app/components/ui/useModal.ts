import { type SyntheticEvent, useEffect, useRef } from "react";

/**
 * Shows the `<dialog>` that gets these props as a modal while `open`.
 * `onClose` tells of a close by the browser, such as on Escape. A `locked` one
 * stays open.
 */
export function useModal(
  open: boolean,
  onClose: () => void,
  { locked = false }: { locked?: boolean } = {},
) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open === open) return;
    if (open) dialog.showModal();
    else dialog.close();
  }, [open]);

  return {
    ref,
    // The event comes some time after the close. A close from here needs no
    // answer, and the dialog can be open again by then.
    onClose: (event: SyntheticEvent<HTMLDialogElement>) => {
      const dialog = event.currentTarget;
      if (!open || dialog.open) return;
      // Browsers close on a second Escape whatever `onCancel` says.
      if (locked) dialog.showModal();
      else onClose();
    },
    onCancel: (event: SyntheticEvent<HTMLDialogElement>) => {
      if (locked) event.preventDefault();
    },
  };
}
