import { z } from "zod";

const email = z.email("Invalid email address").toLowerCase();
const code = z.string().regex(/^\d{6}$/, "Enter the 6-digit code");

export const authSchema = z.object({ email, code });
export const emailSchema = z.object({ email });
export const codeSchema = z.object({ code });
