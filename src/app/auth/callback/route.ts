import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getRequestOrigin, sanitizeRedirectPath } from "@/lib/auth-helpers";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "email",
  "recovery",
  "invite",
  "email_change",
]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = getRequestOrigin(request);

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type");
  const rawNext = searchParams.get("next");
  const next = sanitizeRedirectPath(rawNext, "/dashboard");
  const isRecoveryFlow = otpType === "recovery" || next === "/auth/reset-password";
  const errorCode = searchParams.get("error_code");
  const errorParam = searchParams.get("error");

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      if (isRecoveryFlow) {
        const resetTarget = sanitizeRedirectPath(rawNext, "/auth/reset-password");
        return NextResponse.redirect(`${origin}${resetTarget}`);
      }

      const { data: { user } } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("onboarding_completed")
          .eq("user_id", user.id)
          .single();

        const destination = profile?.onboarding_completed ? next : "/onboarding";
        return NextResponse.redirect(`${origin}${destination}`);
      }

      return NextResponse.redirect(`${origin}/onboarding`);
    }

    const mappedError = isRecoveryFlow
      ? "invalid_reset_link"
      : error.code === "otp_expired" || /expired|invalid/i.test(error.message)
        ? "otp_expired"
        : "auth_callback_failed";
    return NextResponse.redirect(`${origin}/auth/login?error=${mappedError}`);
  }

  if (tokenHash && otpType && ALLOWED_OTP_TYPES.has(otpType as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType as EmailOtpType,
    });

    if (!error) {
      if (otpType === "recovery") {
        const resetTarget = sanitizeRedirectPath(rawNext, "/auth/reset-password");
        return NextResponse.redirect(`${origin}${resetTarget}`);
      }

      const { data: { user } } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("onboarding_completed")
          .eq("user_id", user.id)
          .single();

        const destination = profile?.onboarding_completed ? next : "/onboarding";
        return NextResponse.redirect(`${origin}${destination}`);
      }

      return NextResponse.redirect(`${origin}/onboarding`);
    }

    const mappedError =
      error.code === "otp_expired" || /expired|invalid/i.test(error.message)
        ? "otp_expired"
        : "auth_callback_failed";
    return NextResponse.redirect(`${origin}/auth/login?error=${mappedError}`);
  }

  if (errorCode === "otp_expired" || errorParam === "access_denied") {
    return NextResponse.redirect(`${origin}/auth/login?error=otp_expired`);
  }

  return NextResponse.redirect(`${origin}/auth/login?error=auth_callback_failed`);
}
