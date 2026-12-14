import { z } from "zod";

/**
 * Zod schemas describe what valid input looks like. We use them on the server to
 * check form data before touching the database. Never trust what the browser sends.
 */
// Trim and lowercase *first*, then check the format, so " Sam@Mail.com " is accepted.
const emailField = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));

export const signInSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Enter your password."),
});

export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  email: emailField,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(72, "Password must be at most 72 characters."), // bcrypt only uses the first 72 bytes
});

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
