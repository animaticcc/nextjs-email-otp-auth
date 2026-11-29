import { resolveMx } from "node:dns/promises";
import nodemailer, { type TestAccount } from "nodemailer";

export async function hasMxRecord(email: string): Promise<boolean> {
  const domain = email.includes("@") ? email.split("@")[1] : email;
  if (!domain) return false;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      resolveMx(domain),
      new Promise<null>((_, reject) => {
        timer = setTimeout(() => reject(new Error("MX timeout")), 2000);
      }),
    ]);
    return result != null && result.length > 0;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === "ENOTFOUND" || code === "ENODATA") {
      return false;
    }
    console.warn(`[Auth] MX lookup skipped for ${domain}:`, error);
    return true;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

let testAccountPromise: Promise<TestAccount> | null = null;
let cachedSmtpTransporter: ReturnType<
  typeof nodemailer.createTransport
> | null = null;
let cachedEtherealTransporter: ReturnType<
  typeof nodemailer.createTransport
> | null = null;

async function getMailTransport() {
  if (process.env.SMTP_HOST) {
    const port = Number(process.env.SMTP_PORT) || 587;
    if (!cachedSmtpTransporter) {
      cachedSmtpTransporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: port === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    }

    return {
      transporter: cachedSmtpTransporter,
      fromAddress: process.env.SMTP_USER,
      isDev: false,
    };
  }

  if (!testAccountPromise) {
    testAccountPromise = nodemailer.createTestAccount().catch((err) => {
      testAccountPromise = null;
      throw err;
    });
  }
  const testAccount = await testAccountPromise;

  if (!cachedEtherealTransporter) {
    cachedEtherealTransporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
  }

  return {
    transporter: cachedEtherealTransporter,
    fromAddress: testAccount.user,
    isDev: true,
  };
}

export async function sendCode({
  to,
  subject,
  code,
}: {
  to: string;
  subject: string;
  code: string;
}) {
  const appName = process.env.APP_NAME || "Auth App";
  const { transporter, fromAddress, isDev } = await getMailTransport();

  const info = await transporter.sendMail({
    from: `${appName} <${fromAddress}>`,
    to,
    subject,
    text: `Your sign-in verification code is: ${code}\n\nThis code is valid for 10 minutes. If you didn't request it, you can safely ignore this email.`,
    html: `
            <div style="text-align:center;max-width:420px;margin:40px auto;background:#1a1a1a;color:#fff;padding:24px;border-radius:12px;font-family:sans-serif">
                <h2>Sign-in verification</h2>
                <div style="font-size:28px;font-weight:700;letter-spacing:5px;margin:16px 0;padding:12px 0;border-radius:10px;border:1px solid #333;background:#262626">
                    ${code}
                </div>
                <p style="color:#888;font-size:14px">
                    This code is valid for 10 minutes. If you didn&apos;t request it, you can safely ignore this email.
                </p>
            </div>
        `,
  });

  if (isDev) {
    console.log(`[Auth] OTP code for ${to}: ${code}`);
    console.log(
      `[Auth] Ethereal Preview URL: ${nodemailer.getTestMessageUrl(info)}`,
    );
  }
}
