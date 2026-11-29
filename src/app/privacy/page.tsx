import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">Privacy Policy</h1>
      <p className="text-sm text-muted-foreground">
        This is a placeholder Privacy Policy page. Replace this content with
        your application&apos;s privacy policy before deploying to production.
      </p>
      <Link
        href="/"
        className="w-fit text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Back to home
      </Link>
    </main>
  );
}
