"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { MapPin, Users, Wifi, AlertCircle, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SaveListingButton } from "@/components/listings/save-listing-button";
import { formatCurrency } from "@/lib/utils";
import type { Listing } from "@/lib/types";

interface Props {
  listings: Listing[];
  error?: boolean;
  savedListingIds?: string[];
  isAuthenticated?: boolean;
  redirectTo?: string;
}

export function ListingCard({
  listing,
  initialSaved = false,
  isAuthenticated = false,
  redirectTo = "/listings",
  onSaveToggle,
  onSaveError,
}: {
  listing: Listing;
  initialSaved?: boolean;
  isAuthenticated?: boolean;
  redirectTo?: string;
  onSaveToggle?: (listingId: string, saved: boolean) => void;
  onSaveError?: (message: string | null) => void;
}) {
  const photo = [...(listing.listing_photos || [])].sort((a, b) => a.order - b.order)[0];
  const roomTypeLabel = {
    private: "Private Room",
    shared: "Shared Room",
    entire_flat: "Entire Flat",
  }[listing.room_type];

  return (
    <div className="relative group bg-white rounded-[14px] border border-[var(--color-border)] overflow-hidden hover:border-[var(--color-plum-300)] hover:shadow-sm transition-all">
      <div className="absolute top-3 right-3 z-10">
        <SaveListingButton
          listingId={listing.id}
          initialSaved={initialSaved}
          isAuthenticated={isAuthenticated}
          redirectTo={redirectTo}
          variant="icon"
          onToggleChange={(nextSaved) => onSaveToggle?.(listing.id, nextSaved)}
          onError={onSaveError}
        />
      </div>

      <Link href={`/listings/${listing.id}`} className="block">
        {/* Photo */}
        <div className="aspect-[4/3] bg-[var(--color-surface-secondary)] relative overflow-hidden">
          {photo ? (
            <Image
              src={photo.url}
              alt={listing.title}
              fill
              className="object-cover group-hover:scale-105 transition-transform duration-300"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <div className="w-12 h-12 rounded-xl bg-[var(--color-plum-100)] flex items-center justify-center">
                <span className="text-[var(--color-accent)] font-bold">L</span>
              </div>
            </div>
          )}
          <div className="absolute top-3 left-3">
            <Badge className="text-[10px]">{roomTypeLabel}</Badge>
          </div>
        </div>

        {/* Content */}
        <div className="p-4">
          <div className="flex items-start justify-between gap-2 mb-2">
            <h3 className="text-sm font-semibold text-[var(--color-text-primary)] line-clamp-1 flex-1">
              {listing.title}
            </h3>
            <span className="text-sm font-bold text-[var(--color-accent)] shrink-0">
              {formatCurrency(listing.rent)}<span className="font-normal text-xs text-[var(--color-text-muted)]">/mo</span>
            </span>
          </div>

          <div className="flex items-center gap-1 text-xs text-[var(--color-text-muted)] mb-3">
            <MapPin size={11} className="shrink-0" />
            <span className="line-clamp-1">{listing.area || listing.location}</span>
          </div>

          <div className="flex items-center gap-3 text-xs text-[var(--color-text-muted)]">
            <div className="flex items-center gap-1">
              <Users size={11} />
              <span>{listing.total_occupants} occupant{listing.total_occupants !== 1 ? "s" : ""}</span>
            </div>
            <span className="capitalize">{listing.furnished.replace("_", " ")}</span>
            {listing.amenities?.includes("wifi") && (
              <div className="flex items-center gap-1">
                <Wifi size={11} />
                <span>WiFi</span>
              </div>
            )}
          </div>
        </div>
      </Link>
    </div>
  );
}

export function ListingGrid({
  listings,
  error,
  savedListingIds = [],
  isAuthenticated = false,
  redirectTo = "/listings",
}: Props) {
  const [saveError, setSaveError] = useState<string | null>(null);
  const savedSet = useMemo(() => new Set(savedListingIds), [savedListingIds]);

  if (error) {
    return (
      <div className="rounded-[12px] border border-red-200 bg-red-50 p-8 text-center">
        <p className="text-sm text-red-600">Failed to load listings. Please try again.</p>
      </div>
    );
  }

  if (listings.length === 0) {
    return (
      <div className="rounded-[12px] border border-[var(--color-border)] bg-white p-12 text-center">
        <div className="w-12 h-12 rounded-full bg-[var(--color-plum-100)] flex items-center justify-center mx-auto mb-4">
          <MapPin className="text-[var(--color-accent)]" size={20} />
        </div>
        <p className="font-medium text-[var(--color-text-primary)] mb-1">No listings found</p>
        <p className="text-sm text-[var(--color-text-muted)]">
          Try adjusting your filters or search in a different area.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {saveError && (
        <div
          role="alert"
          className="rounded-[12px] border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3 text-sm text-red-700"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{saveError}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveError(null)}
            aria-label="Dismiss error"
            className="p-1 rounded-md hover:bg-red-100 transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
        {listings.map((listing) => (
          <ListingCard
            key={listing.id}
            listing={listing}
            initialSaved={savedSet.has(listing.id)}
            isAuthenticated={isAuthenticated}
            redirectTo={redirectTo}
            onSaveError={setSaveError}
          />
        ))}
      </div>
    </div>
  );
}
