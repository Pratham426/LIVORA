"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/ui/logo";
import { createClient } from "@/lib/supabase/client";
import { getAuthRedirectUrl } from "@/lib/auth-helpers";

const schema = z.object({
  email: z.string().email("Please enter a valid email"),
});

type FormData = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const supabase = createClient();

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  async function onSubmit(data: FormData) {
    setAuthError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(data.email, {
      redirectTo: getAuthRedirectUrl("/auth/callback?next=/auth/reset-password"),
    });

    if (error) {
      setAuthError(error.message);
      return;
    }

    setSent(true);
  }

  if (sent) {
    return (
      <div className="min-h-screen bg-[var(--color-background)] flex items-center justify-center px-4">
        <div className="w-full max-w-sm text-center">
          <h2 className="text-2xl font-bold mb-3">Reset link sent</h2>
          <p className="text-[var(--color-text-muted)] text-sm">
            Check your email for a password reset link.
          </p>
          <Link href="/auth/login" className="mt-6 inline-block">
            <Button variant="outline" size="sm">Back to Login</Button>
          </Link>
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
          <h1 className="text-2xl font-bold mb-1">Reset your password</h1>
          <p className="text-sm text-[var(--color-text-muted)] mb-8">
            Enter your email and we&apos;ll send you a reset link.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="you@example.com" {...register("email")} />
              {errors.email && <p className="text-xs text-red-500">{errors.email.message}</p>}
            </div>

            {authError && (
              <div className="rounded-[8px] bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-600">
                {authError}
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
              Send Reset Link
            </Button>
          </form>
        </div>

        <p className="text-center text-sm text-[var(--color-text-muted)] mt-6">
          <Link href="/auth/login" className="text-[var(--color-accent)] hover:underline">
            Back to login
          </Link>
        </p>
      </div>
    </div>
  );
}
