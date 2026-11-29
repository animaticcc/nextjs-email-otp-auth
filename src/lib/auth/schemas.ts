import { z } from "zod";

const email = z
  .string()
  .trim()
  .pipe(z.email("Invalid email address"))
  .transform((value) => value.toLowerCase());
const code = z.string().regex(/^\d{6}$/, "Enter the 6-digit code");

export const authSchema = z.object({ email, code });
export const emailSchema = z.object({ email });
export const codeSchema = z.object({ code });
