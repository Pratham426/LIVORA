"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { extractErrorMessage } from "@/lib/listings-config";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ReportFormProps {
  isAuthenticated: boolean;
  initialListingId?: string;
  initialType?: "listing" | "user" | "message";
  initialTargetId?: string;
}

export function ReportForm({
  isAuthenticated,
  initialListingId = "",
  initialType,
  initialTargetId = "",
}: ReportFormProps) {
  const supabase = useMemo(() => createClient(), []);
  const resolvedType: "listing" | "user" | "message" =
    initialType && ["listing", "user", "message"].includes(initialType)
      ? initialType
      : "listing";
  const resolvedTarget = initialTargetId || initialListingId;
  const [reportType, setReportType] = useState<"listing" | "user" | "message">(
    resolvedType
  );
  const [targetId, setTargetId] = useState(resolvedTarget);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-8 text-center space-y-4">
        <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
          Sign in to submit a report
        </h2>
        <p className="text-sm text-[var(--color-text-muted)] max-w-md mx-auto">
          Reports are tied to an authenticated account to prevent spam and help moderators follow up
          safely.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link href="/auth/login?redirect=/report">
            <Button size="sm">Log In</Button>
          </Link>
          <Link href="/auth/signup">
            <Button variant="outline" size="sm">
              Sign Up
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-green-100 text-green-700 flex items-center justify-center mx-auto">
          <CheckCircle2 size={22} />
        </div>
        <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
          Report submitted
        </h2>
        <p className="text-sm text-[var(--color-text-muted)] max-w-md mx-auto">
          Thank you for flagging this issue. Your report has been recorded with status{" "}
          <code>pending</code>.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSubmitted(false);
              setReason("");
              setTargetId("");
            }}
          >
            Submit Another
          </Button>
          <Link href="/listings">
            <Button size="sm">Back to Listings</Button>
          </Link>
        </div>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedReason = reason.trim();
    if (trimmedReason.length < 10 || trimmedReason.length > 1000) {
      setError("Please describe the issue using between 10 and 1000 characters.");
      return;
    }

    const trimmedTarget = targetId.trim();
    if (trimmedTarget && !UUID_REGEX.test(trimmedTarget)) {
      setError("Target ID must be a valid UUID (or leave it blank).");
      return;
    }

    setSubmitting(true);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Please sign in again before submitting a report.");
        return;
      }

      const payload: {
        reporter_id: string;
        report_type: "listing" | "user" | "message";
        reason: string;
        target_listing_id?: string;
        target_user_id?: string;
        target_message_id?: string;
      } = {
        reporter_id: user.id,
        report_type: reportType,
        reason: trimmedReason,
      };

      if (trimmedTarget) {
        if (reportType === "listing") payload.target_listing_id = trimmedTarget;
        if (reportType === "user") payload.target_user_id = trimmedTarget;
        if (reportType === "message") payload.target_message_id = trimmedTarget;
      }

      const { error: insertError } = await supabase.from("reports").insert(payload);

      if (insertError) {
        throw insertError;
      }

      setSubmitted(true);
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          "Unable to submit your report right now. Please try again later."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 sm:p-8 space-y-5"
    >
      <div className="space-y-1.5">
        <Label htmlFor="report_type">What are you reporting?</Label>
        <select
          id="report_type"
          value={reportType}
          onChange={(e) => setReportType(e.target.value as "listing" | "user" | "message")}
          disabled={submitting}
          className="w-full h-10 rounded-[8px] border border-[var(--color-border)] bg-white px-3 text-sm text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
        >
          <option value="listing">Room Listing</option>
          <option value="user">User Profile</option>
          <option value="message">Message</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="target_id">
          Listing / User / Message ID <span className="text-[var(--color-text-muted)]">(optional)</span>
        </Label>
        <Input
          id="target_id"
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
          placeholder="Optional UUID from the listing URL"
          disabled={submitting}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reason">
          Details <span className="text-red-500">*</span>
        </Label>
        <Textarea
          id="reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Describe what happened (10 to 1000 characters)..."
          rows={5}
          maxLength={1000}
          required
          disabled={submitting}
        />
        <p className="text-xs text-[var(--color-text-muted)] text-right">
          {reason.trim().length} / 1000
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[8px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-start gap-2"
        >
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex justify-end">
        <Button type="submit" loading={submitting}>
          Submit Report
        </Button>
      </div>
    </form>
  );
}
