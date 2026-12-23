import { RefObject, useEffect } from "react";
import { FieldValues, FormState } from "react-hook-form";

export function reveal(control: Element | null | undefined) {
  if (!(control instanceof HTMLElement)) return;
  control.focus({ preventScroll: true });
  control.scrollIntoView({ block: "nearest" });
}

/** After a submit, goes to the first field with a problem, whether the form found it or the server. */
export function useRevealInvalid<Values extends FieldValues>(
  formRef: RefObject<HTMLFormElement>,
  { submitCount, isSubmitting }: FormState<Values>,
) {
  useEffect(() => {
    if (submitCount > 0 && !isSubmitting) reveal(formRef.current?.querySelector('[aria-invalid="true"]'));
  }, [formRef, submitCount, isSubmitting]);
}
