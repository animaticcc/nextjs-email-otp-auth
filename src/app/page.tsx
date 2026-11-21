"use client";

import { useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import LoginDialog from "@/components/login-dialog";

export default function HomePage() {
  const { data: session, status } = useSession();
  const [open, setOpen] = useState(false);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 gap-4">
      <h1 className="text-2xl font-bold">Next.js Email OTP Auth</h1>

      {status === "loading" ? (
        <p className="text-muted-foreground">Loading...</p>
      ) : session?.user ? (
        <div className="flex flex-col items-center gap-4 p-6 border rounded-xl">
          <p>
            Signed in as: <strong>{session.user.email}</strong>
          </p>
          <p className="text-xs text-muted-foreground">
            ID: {session.user.id} | Role: {session.user.role}
          </p>
          <Button variant="destructive" onClick={() => signOut()}>
            Sign out
          </Button>
        </div>
      ) : (
        <Button onClick={() => setOpen(true)}>Sign in with Email</Button>
      )}

      <LoginDialog open={open} setOpen={setOpen} />
    </main>
  );
}
