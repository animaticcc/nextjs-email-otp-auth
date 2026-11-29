# Next.js Email OTP Auth

An open-source starter template for **Passwordless Email OTP Authentication** built with **Next.js 16** (App Router): sign in and automatically register users with a one-time 6-digit verification code sent via email — no passwords required.

## Screenshots

| Enter Email | Enter Verification Code |
| :---: | :---: |
| ![Enter Email](./public/docs/auth-form.png) | ![Enter Verification Code](./public/docs/otp-code.png) |

### Email Preview (Ethereal Dev Mode)

![Email Preview](./public/docs/email-preview.png)

## Features

- **Passwordless Sign-In & Auto-Registration** — new users are created automatically on first successful code verification (`prisma.user.upsert`).
- **Secure OTP Generation & Storage** — cryptographically random 6-digit codes (`node:crypto` `randomInt`) hashed with `bcrypt` before storing in PostgreSQL.
- **Brute-Force & Spam Protection**:
  - Code expiration (TTL): **10 minutes**
  - Maximum verification attempts: **5 attempts**
  - Resend cooldown: **60 seconds** (HTTP `429`)
- **Email Domain MX Verification** — checks DNS MX records before issuing a code (`hasMxRecord` via `node:dns/promises` with a 2s timeout).
- **Zero-Config Dev Email via Ethereal Email** — if `SMTP_HOST` is not set, a test account is automatically created using `nodemailer.createTestAccount()`, printing both the OTP code and the Ethereal preview URL to the server console.
- **Modern UI Without Radix** — `shadcn/ui` (`base-nova` style) built on `@base-ui/react`, dark mode enabled by default, loading spinners on disabled buttons, and form validation with `react-hook-form` (`Controller`) + `zod` v4 + `Field`.

## Tech Stack

- **Framework:** Next.js 16 (App Router, `src/` directory, Turbopack), React 19, TypeScript
- **Styling & UI:** Tailwind CSS v4, `shadcn/ui` (`base-nova`) on `@base-ui/react`, `input-otp`, `sonner`, `next-themes`, `lucide-react`
- **Forms & Validation:** `react-hook-form` (`Controller`), `zod` v4, `@hookform/resolvers`
- **Database:** PostgreSQL + Prisma ORM v7 (`prisma-client-js`, `@prisma/adapter-pg`, `pg`, `prisma.config.ts`)
- **Authentication:** `next-auth` v4 (`CredentialsProvider`, JWT sessions with `id`, `email`, and `role`)
- **Email & Security:** `nodemailer`, `bcrypt`, `node:crypto`, `node:dns/promises`

## Project Structure

```text
├── prisma/
│   ├── migrations/                    # Prisma database migrations
│   └── schema.prisma                  # User (with Role enum) and EmailCode models
├── public/
│   └── docs/                          # Documentation screenshots
├── prisma.config.ts                   # Prisma v7 configuration (dotenv + DATABASE_URL)
├── .env.example                       # Environment variables template
└── src/
    ├── app/
    │   ├── api/auth/
    │   │   ├── [...nextauth]/route.ts # NextAuth GET/POST route handler
    │   │   └── send-code/route.ts     # OTP generation, hashing, and email dispatch
    │   ├── globals.css                # Tailwind CSS v4 theme and shadcn/ui tokens
    │   ├── layout.tsx                 # Root layout with ThemeProvider, SessionProvider, and Toaster
    │   └── page.tsx                   # Demo page with sign-in modal, session info, and sign-out
    ├── components/
    │   ├── login-dialog.tsx           # Two-step auth dialog (Email -> 6-digit OTP)
    │   ├── session-provider.tsx       # Client-side NextAuth SessionProvider wrapper
    │   └── ui/                        # shadcn/ui components (base-nova / @base-ui/react)
    ├── lib/
    │   ├── auth/
    │   │   ├── auth.ts                # NextAuth config (authorize, jwt & session callbacks)
    │   │   ├── email.ts               # MX lookup and email transport (SMTP / Ethereal fallback)
    │   │   └── schemas.ts             # Zod v4 schemas (emailSchema, codeSchema, authSchema)
    │   ├── prisma.ts                  # Singleton PrismaClient with @prisma/adapter-pg
    │   └── utils.ts                   # cn() class-merging helper
    └── types/
        └── next-auth.d.ts             # Type augmentation for User, Session, and JWT
```

## How Authentication Works

1. **Request Verification Code (`POST /api/auth/send-code`)**:
   - Validates and lowercases the email via `emailSchema` (`zod` v4).
   - Verifies that the email domain has valid MX records via `hasMxRecord`.
   - Enforces a 60-second resend cooldown per email address.
   - Generates a cryptographically random 6-digit OTP (`randomInt(100000, 1000000)`), hashes it with `bcrypt`, and upserts the `EmailCode` record with `attempts = 0` and `expiresAt = +10m`.
   - Sends an HTML email via configured SMTP or Ethereal Email in development.
2. **Verify Code & Sign In (`signIn("credentials")` -> `src/lib/auth/auth.ts`)**:
   - Validates `email` and 6-digit `code` via `authSchema`.
   - Fetches the `EmailCode` record and checks expiration (`expiresAt`) and attempt count (`attempts < 5`).
   - Verifies the code with `bcrypt.compare`; increments `attempts` on mismatch.
   - On success, upserts the `User` record, deletes the used `EmailCode` entry, and issues a signed JWT session containing `id`, `email`, and `role`.

## Quick Start

### 1. Clone and Install Dependencies

```bash
git clone https://github.com/<your-username>/nextjs-email-otp-auth.git
cd nextjs-email-otp-auth
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Update the variables in `.env`:

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (e.g. `postgresql://user:password@localhost:5432/auth_db?schema=public`) |
| `NEXTAUTH_URL` | Yes | Application base URL (`http://localhost:3000` for local development) |
| `NEXTAUTH_SECRET` | Yes | Secret key used to sign NextAuth JWTs |
| `APP_NAME` | No | Sender display name in the email `From` header (defaults to `Auth App`) |
| `SMTP_HOST` | No (dev) | SMTP server hostname. Leave unset to use **Ethereal Email** dev mode |
| `SMTP_PORT` | When SMTP is set | SMTP port (`465` for SSL, `587` for STARTTLS) |
| `SMTP_USER` | When SMTP is set | SMTP username / sender email |
| `SMTP_PASS` | When SMTP is set | SMTP password |

### 3. Database & Prisma Migration

Make sure PostgreSQL is running (local Postgres, Docker, or Prisma's built-in local Postgres via `npx prisma dev`).

Run the initial migration and generate Prisma Client:

```bash
npx prisma migrate dev --name init
npx prisma generate
```

### 4. Start the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Local Testing Flow

1. Click **Sign in with Email** on the home page.
2. Enter an email address with a valid domain (e.g. `test@gmail.com`) and click **Send code**.
3. If `SMTP_HOST` is unset, check the `npm run dev` server console for the OTP code and Ethereal preview link:
   ```text
   [Auth] OTP code for test@gmail.com: 123456
   [Auth] Ethereal Preview URL: https://ethereal.email/message/...
   ```
4. Enter the 6-digit code in the dialog and click **Verify code**.
5. Once signed in, the dialog closes and the page displays your `email`, `ID`, `Role`, and the **Sign out** button.
6. You can also verify edge cases:
   - Requesting a new code within 60 seconds returns HTTP `429`.
   - Entering an invalid code 5 times invalidates the current OTP until a new one is requested.
   - Using a non-existent domain is rejected by the DNS MX check.

## Available Scripts

```bash
npm run dev       # Start the development server
npm run build     # Create an optimized production build
npm run start     # Start the production server
npm run lint      # Run ESLint
npx tsc --noEmit  # Run TypeScript type checking
```

## License

MIT
