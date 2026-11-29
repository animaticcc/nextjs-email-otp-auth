"use client";

import { z } from "zod";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import { MailIcon } from "lucide-react";

import { emailSchema, codeSchema } from "@/lib/auth/schemas";

import { toast } from "sonner";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";

export default function LoginDialog({
  open,
  setOpen,
  onSuccess,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  onSuccess?: () => void;
}) {
  const [step, setStep] = useState<"email" | "code">("email");
  const [timeLeft, setTimeLeft] = useState(0);
  const [isSending, setIsSending] = useState(false);

  const emailForm = useForm<z.infer<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: "" },
    shouldUnregister: false,
  });

  const codeForm = useForm<z.infer<typeof codeSchema>>({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: "" },
    shouldUnregister: false,
  });

  async function sendCode(data: z.infer<typeof emailSchema>) {
    try {
      setIsSending(true);

      const res = await fetch("/api/auth/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.email }),
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => null);

        if (res.status !== 429) {
          emailForm.setError("email", {
            type: "manual",
            message: payload?.error ?? "Failed to send code",
          });
          return;
        }
      }

      setStep("code");
      setTimeLeft(60);
      codeForm.reset();
    } catch {
      emailForm.setError("email", {
        type: "manual",
        message: "Network error. Please check your connection and try again.",
      });
    } finally {
      setIsSending(false);
    }
  }

  async function resendCode(data: z.infer<typeof emailSchema>) {
    try {
      setIsSending(true);

      const res = await fetch("/api/auth/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.email }),
      });

      if (res.ok) {
        toast.success("Code resent");
        setTimeLeft(60);
      } else {
        const payload = await res.json().catch(() => null);

        if (res.status === 429) {
          toast.error("Too many requests. Please try again later.");
          setTimeLeft(60);
        } else {
          toast.error(payload?.error ?? "Failed to send code");
        }
      }
    } catch {
      toast.error("Network error. Please check your connection and try again.");
    } finally {
      setIsSending(false);
    }
  }

  async function onSubmit(data: z.infer<typeof codeSchema>) {
    const res = await signIn("credentials", {
      email: emailForm.getValues("email"),
      code: data.code,
      redirect: false,
    });

    if (res?.ok) {
      setOpen(false);
      setStep("email");
      setTimeLeft(0);
      emailForm.reset();
      codeForm.reset();
      if (onSuccess) onSuccess();
      toast.success("You have successfully signed in!");
    } else toast.error("Invalid code");
  }

  const formatTime = (s: number) => `0:${s.toString().padStart(2, "0")}`;

  useEffect(() => {
    if (timeLeft <= 0) return;

    const interval = setInterval(() => {
      setTimeLeft((t) => t - 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [timeLeft]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {step === "email" ? "Enter your email" : "Enter verification code"}
          </DialogTitle>
          <DialogDescription>
            {step === "email" ? (
              "We'll send you a one-time code to sign in"
            ) : (
              <>
                Code sent to {emailForm.getValues("email")}.{" "}
                <Button
                  type="button"
                  variant="link"
                  onClick={() => {
                    emailForm.reset();
                    codeForm.reset();
                    setStep("email");
                  }}
                  className="p-0 h-auto font-normal text-muted-foreground underline hover:text-muted-foreground/50"
                >
                  Change
                </Button>
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {step === "email" ? (
          <>
            <form
              key="email"
              onSubmit={emailForm.handleSubmit(sendCode)}
              className="space-y-6"
              noValidate
            >
              <FieldGroup>
                <Controller
                  control={emailForm.control}
                  name="email"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="email">Email address</FieldLabel>
                      <InputGroup>
                        <InputGroupInput
                          id="email"
                          type="email"
                          placeholder="your@email.com"
                          autoComplete="email"
                          aria-invalid={fieldState.invalid}
                          {...field}
                        />
                        <InputGroupAddon>
                          <MailIcon />
                        </InputGroupAddon>
                      </InputGroup>
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              </FieldGroup>
              <Button type="submit" className="w-full" disabled={isSending}>
                {isSending && <Spinner data-icon="inline-start" />}
                Send code
              </Button>
            </form>
            <p className="text-center text-xs text-muted-foreground/50 text-balance">
              By continuing, you agree to our{" "}
              <Link href="/terms" className="underline underline-offset-4">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="underline underline-offset-4">
                Privacy Policy
              </Link>
              .
            </p>
          </>
        ) : (
          <>
            <form
              key="code"
              onSubmit={codeForm.handleSubmit(onSubmit)}
              className="space-y-6"
              noValidate
            >
              <FieldGroup>
                <Controller
                  control={codeForm.control}
                  name="code"
                  render={({ field, fieldState }) => (
                    <Field
                      data-invalid={fieldState.invalid}
                      className="text-center"
                    >
                      <InputOTP
                        containerClassName="justify-center"
                        pattern={REGEXP_ONLY_DIGITS}
                        maxLength={6}
                        aria-invalid={fieldState.invalid}
                        {...field}
                      >
                        <InputOTPGroup className="gap-2.5 *:data-[slot=input-otp-slot]:rounded-md *:data-[slot=input-otp-slot]:border">
                          <InputOTPSlot index={0} />
                          <InputOTPSlot index={1} />
                          <InputOTPSlot index={2} />
                          <InputOTPSlot index={3} />
                          <InputOTPSlot index={4} />
                          <InputOTPSlot index={5} />
                        </InputOTPGroup>
                      </InputOTP>
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              </FieldGroup>
              <Button
                type="submit"
                className="w-full"
                disabled={codeForm.formState.isSubmitting}
              >
                {codeForm.formState.isSubmitting && (
                  <Spinner data-icon="inline-start" />
                )}
                Verify code
              </Button>
            </form>
            <p className="text-center text-sm text-muted-foreground">
              Didn&apos;t receive the code?{" "}
              {timeLeft > 0 ? (
                `Resend in ${formatTime(timeLeft)}`
              ) : (
                <Button
                  type="button"
                  variant="link"
                  className="p-0 h-auto font-normal text-muted-foreground underline hover:text-muted-foreground/50"
                  disabled={isSending}
                  onClick={emailForm.handleSubmit(resendCode)}
                >
                  {isSending && <Spinner data-icon="inline-start" />}
                  Resend
                </Button>
              )}
            </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
