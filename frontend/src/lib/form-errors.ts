import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import { ApiError } from "./api";

/** Puts Laravel validation errors on the matching form fields; everything else becomes a toast. */
export function applyServerErrors<T extends FieldValues>(e: unknown, setError: UseFormSetError<T>, fallback: string) {
  if (e instanceof ApiError && e.status === 422 && Object.keys(e.errors).length) {
    for (const [field, messages] of Object.entries(e.errors)) {
      setError(field as Path<T>, { type: "server", message: messages[0] });
    }
    return;
  }
  toast.error(e instanceof ApiError ? e.message : fallback);
}

export function toastError(e: unknown, fallback: string) {
  toast.error(e instanceof ApiError ? e.message : fallback);
}
