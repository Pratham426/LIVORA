"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  Search,
  AlertCircle,
  RefreshCw,
  Trash2,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ListingCard } from "@/components/listings/listing-grid";
import { createClient } from "@/lib/supabase/client";
import { extractErrorMessage } from "@/lib/listings-config";
import type { SavedListing } from "@/lib/types";

interface SavedListingsClientProps {
  initialSavedListings: SavedListing[];
  initialError?: string | null;
}

export function SavedListingsClient({
  initialSavedListings,
  initialError = null,
}: SavedListingsClientProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [savedItems, setSavedItems] = useState<SavedListing[]>(initialSavedListings);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [retrying, setRetrying] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [removingIds, setRemovingIds] = useState<Record<string, boolean>>({});

  async function handleRetry() {
    setRetrying(true);
    setLoadError(null);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/auth/login?redirect=/saved");
        return;
      }

      const { data, error } = await supabase
        .from("saved_listings")
        .select(`
          id,
          user_id,
          listing_id,
          created_at,
          listings (
            id,
            user_id,
            title,
            description,
            rent,
            deposit,
            location,
            area,
            room_type,
            total_occupants,
            available_from,
            furnished,
            amenities,
            preferred_food,
            preferred_smoking,
            status,
            created_at,
            updated_at,
            listing_photos(id, listing_id, url, "order", created_at)
          )
        `)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setSavedItems((data || []) as unknown as SavedListing[]);
    } catch (err) {
      setLoadError(extractErrorMessage(err, "Failed to load your saved rooms. Please try again."));
    } finally {
      setRetrying(false);
    }
  }

  async function handleRemoveUnavailable(savedRow: SavedListing) {
    if (removingIds[savedRow.id]) return;

    setActionError(null);
    setRemovingIds((prev) => ({ ...prev, [savedRow.id]: true }));
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.push("/auth/login?redirect=/saved");
        return;
      }

      const { error } = await supabase
        .from("saved_listings")
        .delete()
        .eq("user_id", user.id)
        .eq("listing_id", savedRow.listing_id);

      if (error) throw error;

      setSavedItems((prev) => prev.filter((item) => item.id !== savedRow.id));
    } catch (err) {
      setActionError(
        extractErrorMessage(err, "Could not remove this saved listing. Please try again.")
      );
    } finally {
      setRemovingIds((prev) => ({ ...prev, [savedRow.id]: false }));
    }
  }

  function handleUnsaveFromCard(listingId: string, saved: boolean) {
    if (!saved) {
      setSavedItems((prev) => prev.filter((item) => item.listing_id !== listingId));
    }
  }

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-[var(--color-text-primary)]">
            Saved Rooms
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            {savedItems.length} saved room{savedItems.length !== 1 ? "s" : ""}
          </p>
        </div>

        <Link href="/listings">
          <Button variant="outline" className="gap-2 w-full sm:w-auto">
            <Search size={16} />
            Browse Listings
          </Button>
        </Link>
      </div>

      {actionError && (
        <div
          role="alert"
          className="mb-6 rounded-[12px] border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3 text-sm text-red-700"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="p-1 rounded-md hover:bg-red-100 transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {loadError ? (
        <div className="rounded-[16px] border border-red-200 bg-red-50 p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <AlertCircle size={22} className="text-red-600" />
          </div>
          <h2 className="text-base font-semibold text-red-700 mb-1">
            Unable to load saved rooms
          </h2>
          <p className="text-sm text-red-600 mb-6">{loadError}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleRetry()}
            loading={retrying}
            className="gap-2"
          >
            <RefreshCw size={14} />
            Try Again
          </Button>
        </div>
      ) : savedItems.length === 0 ? (
        <div className="rounded-[16px] border border-[var(--color-border)] bg-white p-12 text-center">
          <div className="w-14 h-14 rounded-full bg-[var(--color-plum-100)] flex items-center justify-center mx-auto mb-5">
            <Heart size={24} className="text-[var(--color-accent)]" />
          </div>
          <h2 className="text-lg font-semibold text-[var(--color-text-primary)] mb-2">
            No saved rooms yet
          </h2>
          <p className="text-sm text-[var(--color-text-muted)] max-w-md mx-auto mb-6">
            Tap the heart icon on any room listing to bookmark it here for quick comparison.
          </p>
          <Link href="/listings">
            <Button className="gap-2">
              <Search size={16} />
              Explore Available Rooms
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {savedItems.map((savedRow) => {
            const listing = savedRow.listings;
            const isAvailable = Boolean(listing && listing.status === "active");

            if (!isAvailable) {
              const isRemoving = Boolean(removingIds[savedRow.id]);
              return (
                <div
                  key={savedRow.id}
                  className="rounded-[14px] border border-[var(--color-border)] bg-white p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <span className="inline-block text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)]">
                      Unavailable
                    </span>
                    <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
                      {listing?.title || "Listing no longer available"}
                    </h2>
                    <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                      This listing was paused or removed by its host.
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isRemoving}
                    onClick={() => void handleRemoveUnavailable(savedRow)}
                    className="w-full gap-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                  >
                    {isRemoving ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Trash2 size={14} />
                    )}
                    <span>Remove from Saved</span>
                  </Button>
                </div>
              );
            }

            return (
              <ListingCard
                key={savedRow.id}
                listing={listing!}
                initialSaved={true}
                isAuthenticated={true}
                redirectTo="/saved"
                onSaveToggle={handleUnsaveFromCard}
                onSaveError={setActionError}
              />
            );
          })}
        </div>
      )}
    </>
  );
}
