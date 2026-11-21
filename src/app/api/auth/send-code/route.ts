import { randomInt } from "node:crypto";
import bcrypt from "bcrypt";
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { sendCode, hasMxRecord } from "@/lib/auth/email";
import { emailSchema } from "@/lib/auth/schemas";

const CODE_TTL_MINUTES = 10;
const RESEND_INTERVAL_SECONDS = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = emailSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid email address" },
        { status: 400 },
      );
    }

    const { email } = parsed.data;

    const mxValid = await hasMxRecord(email);
    if (!mxValid) {
      return NextResponse.json(
        {
          error:
            "This email domain does not exist. Please check your email and try again.",
        },
        { status: 400 },
      );
    }

    const emailCode = await prisma.emailCode.findUnique({ where: { email } });
    const now = new Date();

    if (
      emailCode?.lastSentAt &&
      (now.getTime() - emailCode.lastSentAt.getTime()) / 1000 <
        RESEND_INTERVAL_SECONDS
    ) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429 },
      );
    }

    const code = randomInt(100000, 1000000).toString();
    const hash = await bcrypt.hash(code, 10);

    await prisma.emailCode.upsert({
      where: { email },
      update: {
        code: hash,
        attempts: 0,
        lastSentAt: now,
        expiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000),
      },
      create: {
        email,
        code: hash,
        lastSentAt: now,
        expiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000),
      },
    });

    await sendCode({
      to: email,
      subject: "Your sign-in code",
      code,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error sending OTP code:", error);
    return NextResponse.json(
      { error: "Failed to send code. Please try again later." },
      { status: 500 },
    );
  }
}
