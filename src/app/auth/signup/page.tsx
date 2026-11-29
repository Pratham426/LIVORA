"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/ui/logo";
import { createClient } from "@/lib/supabase/client";
import { getAuthRedirectUrl } from "@/lib/auth-helpers";

const schema = z.object({
  fullName: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Must include an uppercase letter")
    .regex(/[0-9]/, "Must include a number"),
});

type FormData = z.infer<typeof schema>;

export default function SignupPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const supabase = createClient();

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  async function onSubmit(data: FormData) {
    setAuthError(null);
    setResendMessage(null);
    setResendError(null);

    const { error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: { full_name: data.fullName },
        emailRedirectTo: getAuthRedirectUrl("/auth/callback"),
      },
    });

    if (error) {
      setAuthError(error.message);
      return;
    }

    setSubmittedEmail(data.email);
    setSuccess(true);
  }

  async function handleResend() {
    if (!submittedEmail || resending) return;
    setResending(true);
    setResendMessage(null);
    setResendError(null);

    const { error } = await supabase.auth.resend({
      type: "signup",
      email: submittedEmail,
      options: {
        emailRedirectTo: getAuthRedirectUrl("/auth/callback"),
      },
    });

    if (error) {
      setResendError(error.message);
    } else {
      setResendMessage("A fresh verification email has been sent. Use only the newest link.");
    }
    setResending(false);
  }

  if (success) {
    return (
      <div className="min-h-screen bg-[var(--color-background)] flex items-center justify-center px-4">
        <div className="w-full max-w-sm text-center">
          <div className="w-16 h-16 rounded-full bg-[var(--color-plum-100)] flex items-center justify-center mx-auto mb-6">
            <span className="text-3xl">✉️</span>
          </div>
          <h2 className="text-2xl font-bold mb-3">Check your email</h2>
          <p className="text-[var(--color-text-muted)] text-sm leading-relaxed">
            We sent a verification link to <span className="font-medium text-[var(--color-text-primary)]">{submittedEmail}</span>.
            Open the link in this same browser to activate your LIVORA account and complete onboarding.
          </p>

          {resendMessage && (
            <div className="mt-4 rounded-[8px] bg-green-50 border border-green-200 px-4 py-3 text-xs text-green-700">
              {resendMessage}
            </div>
          )}
          {resendError && (
            <div className="mt-4 rounded-[8px] bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-600">
              {resendError}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 items-center">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleResend}
              loading={resending}
            >
              Resend verification email
            </Button>
            <Link href="/auth/login">
              <Button variant="outline" size="sm">Back to Login</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-background)] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <Link href="/" className="flex items-center justify-center mb-8">
          <Logo size="lg" priority />
        </Link>

        <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-8">
          <h1 className="text-2xl font-bold mb-1">Create your account</h1>
          <p className="text-sm text-[var(--color-text-muted)] mb-8">
            Start your search for the perfect home and roommate.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="fullName">Full Name</Label>
              <Input
                id="fullName"
                type="text"
                placeholder="Priya Sharma"
                autoComplete="name"
                {...register("fullName")}
              />
              {errors.fullName && (
                <p className="text-xs text-red-500">{errors.fullName.message}</p>
              )}
            </div>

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
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Min. 8 chars with uppercase and number"
                  autoComplete="new-password"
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
              Create Account
              <ArrowRight size={16} />
            </Button>
          </form>

          <p className="text-xs text-[var(--color-text-muted)] mt-6 text-center">
            By signing up you agree to our{" "}
            <Link href="/terms" className="underline">Terms</Link> and{" "}
            <Link href="/privacy" className="underline">Privacy Policy</Link>.
          </p>
        </div>

        <p className="text-center text-sm text-[var(--color-text-muted)] mt-6">
          Already have an account?{" "}
          <Link href="/auth/login" className="text-[var(--color-accent)] font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
