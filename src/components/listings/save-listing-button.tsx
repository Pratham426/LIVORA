"use client";

import { useState, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Heart, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { sanitizeRedirectPath } from "@/lib/auth-helpers";
import { extractErrorMessage } from "@/lib/listings-config";
import { cn } from "@/lib/utils";

interface SaveListingButtonProps {
  listingId: string;
  initialSaved: boolean;
  isAuthenticated: boolean;
  redirectTo?: string;
  variant?: "icon" | "button";
  className?: string;
  onToggleChange?: (saved: boolean) => void;
  onError?: (message: string | null) => void;
}

export function SaveListingButton({
  listingId,
  initialSaved,
  isAuthenticated,
  redirectTo,
  variant = "icon",
  className,
  onToggleChange,
  onError,
}: SaveListingButtonProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const inFlightRef = useRef(false);

  const [saved, setSaved] = useState(initialSaved);
  const [trackedInitialSaved, setTrackedInitialSaved] = useState(initialSaved);
  const [isPending, setIsPending] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  if (initialSaved !== trackedInitialSaved) {
    setTrackedInitialSaved(initialSaved);
    setSaved(initialSaved);
  }

  function getLoginUrl(): string {
    const safeTarget = sanitizeRedirectPath(redirectTo, `/listings/${listingId}`);
    return `/auth/login?redirect=${encodeURIComponent(safeTarget)}`;
  }

  function reportError(message: string | null) {
    setInlineError(message);
    onError?.(message);
  }

  async function handleToggle(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();

    if (inFlightRef.current || isPending) return;

    if (!isAuthenticated) {
      router.push(getLoginUrl());
      return;
    }

    inFlightRef.current = true;
    setIsPending(true);
    reportError(null);

    const previousSaved = saved;
    const nextSaved = !previousSaved;
    setSaved(nextSaved);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setSaved(previousSaved);
        router.push(getLoginUrl());
        return;
      }

      if (nextSaved) {
        const { error: insertError } = await supabase
          .from("saved_listings")
          .insert({
            user_id: user.id,
            listing_id: listingId,
          });

        // 23505 = unique_violation (already saved in another tab/request)
        if (insertError && insertError.code !== "23505") {
          throw insertError;
        }
      } else {
        const { error: deleteError } = await supabase
          .from("saved_listings")
          .delete()
          .eq("user_id", user.id)
          .eq("listing_id", listingId);

        if (deleteError) {
          throw deleteError;
        }
      }

      onToggleChange?.(nextSaved);
    } catch (err) {
      setSaved(previousSaved);
      reportError(
        extractErrorMessage(
          err,
          nextSaved
            ? "Could not save this listing. Please try again."
            : "Could not remove this listing from saved. Please try again."
        )
      );
    } finally {
      inFlightRef.current = false;
      setIsPending(false);
    }
  }

  if (variant === "button") {
    return (
      <div className={cn("flex flex-col items-end gap-1.5", className)}>
        <Button
          type="button"
          variant={saved ? "secondary" : "outline"}
          size="sm"
          disabled={isPending}
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved listings" : "Save listing"}
          onClick={handleToggle}
          className={cn(
            "gap-2 transition-colors",
            saved && "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
          )}
        >
          {isPending ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <Heart
              size={15}
              className={cn(
                "transition-colors",
                saved ? "fill-rose-500 text-rose-500" : "text-[var(--color-text-secondary)]"
              )}
            />
          )}
          <span>{saved ? "Saved" : "Save"}</span>
        </Button>

        {inlineError && (
          <p role="alert" className="text-xs text-red-600 text-right max-w-xs">
            {inlineError}
          </p>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={isPending}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved listings" : "Save listing"}
      title={inlineError || (saved ? "Remove from saved" : "Save listing")}
      onClick={handleToggle}
      className={cn(
        "w-9 h-9 rounded-full bg-white/95 backdrop-blur-sm border border-[var(--color-border)] shadow-xs flex items-center justify-center transition-all hover:scale-105 hover:border-[var(--color-plum-300)] disabled:opacity-70 disabled:cursor-not-allowed",
        saved && "border-rose-200 bg-rose-50/95",
        className
      )}
    >
      {isPending ? (
        <Loader2 size={16} className="animate-spin text-[var(--color-text-muted)]" />
      ) : (
        <Heart
          size={16}
          className={cn(
            "transition-colors",
            saved
              ? "fill-rose-500 text-rose-500"
              : "text-[var(--color-text-secondary)] hover:text-rose-500"
          )}
        />
      )}
    </button>
  );
}
