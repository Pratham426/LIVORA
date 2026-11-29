"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/ui/logo";
import { createClient } from "@/lib/supabase/client";
import { getAuthRedirectUrl, sanitizeRedirectPath } from "@/lib/auth-helpers";

const schema = z.object({
  email: z.string().email("Please enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type FormData = z.infer<typeof schema>;

// Inner component that uses useSearchParams — must be wrapped in Suspense
function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [resendEmail, setResendEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [showResendBox, setShowResendBox] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const callbackError = searchParams.get("error");
  const isVerificationCallbackError =
    callbackError === "auth_callback_failed" || callbackError === "otp_expired";

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormData) {
    setAuthError(null);
    setResendStatus(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });

    if (error) {
      setAuthError(error.message);
      if (/not confirmed|confirm your email/i.test(error.message)) {
        setResendEmail(data.email);
        setShowResendBox(true);
      }
      return;
    }

    const rawRedirect = searchParams.get("redirect");
    const redirect = sanitizeRedirectPath(rawRedirect, "/dashboard");
    router.push(redirect);
    router.refresh();
  }

  async function handleResendVerification() {
    const emailToUse = (resendEmail || getValues("email") || "").trim();
    if (!emailToUse) {
      setResendStatus({ type: "error", text: "Enter your signup email address first." });
      return;
    }

    setResending(true);
    setResendStatus(null);

    const { error } = await supabase.auth.resend({
      type: "signup",
      email: emailToUse,
      options: {
        emailRedirectTo: getAuthRedirectUrl("/auth/callback"),
      },
    });

    if (error) {
      setResendStatus({ type: "error", text: error.message });
    } else {
      setResendStatus({
        type: "success",
        text: `Verification email sent to ${emailToUse}. Open the newest link in this same browser.`,
      });
    }
    setResending(false);
  }

  return (
    <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-8">
      <h1 className="text-2xl font-bold text-[var(--color-text-primary)] mb-1">Welcome back</h1>
      <p className="text-sm text-[var(--color-text-muted)] mb-8">
        Sign in to your LIVORA account
      </p>

      {isVerificationCallbackError && (
        <div className="rounded-[8px] bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-600 mb-5 space-y-2">
          <p>
            {callbackError === "otp_expired"
              ? "Your email verification link expired or was already used. Request a fresh link below and open it in this same browser."
              : "Email verification failed or the link was opened in a different browser. Request a fresh verification link below."}
          </p>
        </div>
      )}

      {callbackError === "invalid_reset_link" && (
        <div className="rounded-[8px] bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-600 mb-5">
          Password reset link is invalid or expired.{" "}
          <Link href="/auth/forgot-password" className="underline font-medium">
            Request a new reset link
          </Link>
          .
        </div>
      )}

      {(isVerificationCallbackError || showResendBox) && (
        <div className="rounded-[10px] bg-[var(--color-plum-50)] border border-[var(--color-plum-200)] p-4 mb-5 space-y-2.5">
          <p className="text-xs font-semibold text-[var(--color-text-primary)]">
            Resend verification email
          </p>
          <div className="flex gap-2">
            <Input
              type="email"
              placeholder="you@gmail.com"
              value={resendEmail}
              onChange={(e) => setResendEmail(e.target.value)}
              className="h-9 text-xs bg-white"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleResendVerification}
              loading={resending}
              className="shrink-0"
            >
              Resend
            </Button>
          </div>
          {resendStatus && (
            <p
              className={`text-xs ${
                resendStatus.type === "success" ? "text-green-700" : "text-red-600"
              }`}
            >
              {resendStatus.text}
            </p>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            {...register("email")}
          />
          {errors.email && (
            <p className="text-xs text-red-500">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/auth/forgot-password"
              className="text-xs text-[var(--color-accent)] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              autoComplete="current-password"
              className="pr-10"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs text-red-500">{errors.password.message}</p>
          )}
        </div>

        {authError && (
          <div className="rounded-[8px] bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-600">
            {authError}
          </div>
        )}

        <Button type="submit" className="w-full gap-2" size="lg" loading={isSubmitting}>
          Sign In
          <ArrowRight size={16} />
        </Button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[var(--color-background)] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <Link href="/" className="flex items-center justify-center mb-8">
          <Logo size="lg" priority />
        </Link>

        <Suspense
          fallback={
            <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-8 h-72 animate-pulse" />
          }
        >
          <LoginForm />
        </Suspense>

        <p className="text-center text-sm text-[var(--color-text-muted)] mt-6">
          Don&apos;t have an account?{" "}
          <Link
            href="/auth/signup"
            className="text-[var(--color-accent)] font-medium hover:underline"
          >
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
