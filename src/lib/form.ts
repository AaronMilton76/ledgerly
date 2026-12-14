import { z } from "zod";

/**
 * The standard shape every server action returns to its form:
 * success info, or errors to show the user.
 */
export type FormState =
  | {
      ok?: boolean;
      message?: string;
      error?: string;
      fieldErrors?: Record<string, string[] | undefined>;
      /** Values to put back in the form after an error (React resets forms after an action). */
      values?: Record<string, string>;
    }
  | undefined;

/** Turns a Zod validation error into `{ fieldName: ["message", ...] }` for the form. */
export function toFieldErrors(error: z.ZodError): Record<string, string[] | undefined> {
  return z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
}
