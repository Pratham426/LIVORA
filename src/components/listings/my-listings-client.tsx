"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Plus,
  Eye,
  Pencil,
  Trash2,
  MapPin,
  Home,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DeleteListingDialog } from "@/components/listings/delete-listing-dialog";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils";
import {
  deleteOwnedListingWithPhotos,
  extractErrorMessage,
} from "@/lib/listings-config";
import type { Listing } from "@/lib/types";

interface MyListingsClientProps {
  initialListings: Listing[];
  initialError?: string | null;
}

const STATUS_BADGE: Record<string, { label: string; variant: "success" | "warning" | "neutral" }> = {
  active: { label: "Active", variant: "success" },
  paused: { label: "Paused", variant: "warning" },
  deleted: { label: "Deleted", variant: "neutral" },
};

const ROOM_TYPE_LABELS: Record<string, string> = {
  private: "Private Room",
  shared: "Shared Room",
  entire_flat: "Entire Flat",
};

export function MyListingsClient({
  initialListings,
  initialError = null,
}: MyListingsClientProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [listings, setListings] = useState<Listing[]>(initialListings);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [retrying, setRetrying] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Listing | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleRetry() {
    setRetrying(true);
    setLoadError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push("/auth/login?redirect=/my-listings");
        return;
      }

      const { data, error } = await supabase
        .from("listings")
        .select(`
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
          listing_photos(id, listing_id, url, storage_path, "order", created_at)
        `)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setListings((data || []) as Listing[]);
    } catch (err) {
      setLoadError(extractErrorMessage(err, "Failed to load your listings. Please try again."));
    } finally {
      setRetrying(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      await deleteOwnedListingWithPhotos(supabase, deleteTarget.id);
      setListings((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      router.refresh();
    } catch (err) {
      setDeleteError(extractErrorMessage(err, "Failed to delete listing. Please try again."));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-[var(--color-text-primary)]">
            My Listings
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            {listings.length} listing{listings.length !== 1 ? "s" : ""} posted by you
          </p>
        </div>

        <Link href="/listings/create">
          <Button className="gap-2 w-full sm:w-auto">
            <Plus size={16} />
            Create Listing
          </Button>
        </Link>
      </div>

      {loadError ? (
        <div className="rounded-[16px] border border-red-200 bg-red-50 p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <AlertCircle size={22} className="text-red-600" />
          </div>
          <h2 className="text-base font-semibold text-red-700 mb-1">
            Unable to load your listings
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
      ) : listings.length === 0 ? (
        <div className="rounded-[16px] border border-[var(--color-border)] bg-white p-12 text-center">
          <div className="w-14 h-14 rounded-full bg-[var(--color-plum-100)] flex items-center justify-center mx-auto mb-5">
            <Home size={24} className="text-[var(--color-accent)]" />
          </div>
          <h2 className="text-lg font-semibold text-[var(--color-text-primary)] mb-2">
            You haven&apos;t posted any listings yet
          </h2>
          <p className="text-sm text-[var(--color-text-muted)] max-w-md mx-auto mb-6">
            Share your available room or flat with verified flatmates across India.
          </p>
          <Link href="/listings/create">
            <Button className="gap-2">
              <Plus size={16} />
              Post Your First Listing
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {listings.map((listing) => {
            const sortedPhotos = [...(listing.listing_photos || [])].sort(
              (a, b) => a.order - b.order
            );
            const primaryPhoto = sortedPhotos[0];
            const statusInfo = STATUS_BADGE[listing.status] || {
              label: listing.status,
              variant: "neutral" as const,
            };

            return (
              <div
                key={listing.id}
                className="bg-white rounded-[16px] border border-[var(--color-border)] overflow-hidden flex flex-col hover:border-[var(--color-plum-300)] transition-colors"
              >
                {/* Primary Photo */}
                <Link
                  href={`/listings/${listing.id}`}
                  className="aspect-[16/10] bg-[var(--color-surface-secondary)] relative overflow-hidden block group"
                >
                  {primaryPhoto ? (
                    <Image
                      src={primaryPhoto.url}
                      alt={listing.title}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[var(--color-text-muted)]">
                      <Home size={22} className="text-[var(--color-accent)]" />
                      <span className="text-xs">No photo</span>
                    </div>
                  )}

                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                  </div>
                  <div className="absolute top-3 right-3">
                    <Badge variant="outline">
                      {ROOM_TYPE_LABELS[listing.room_type] || listing.room_type}
                    </Badge>
                  </div>
                </Link>

                {/* Card Details */}
                <div className="p-5 flex-1 flex flex-col">
                  <Link href={`/listings/${listing.id}`} className="hover:text-[var(--color-accent)] transition-colors">
                    <h2 className="text-base font-semibold text-[var(--color-text-primary)] line-clamp-1">
                      {listing.title}
                    </h2>
                  </Link>

                  <div className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] mt-1.5">
                    <MapPin size={12} className="shrink-0" />
                    <span className="line-clamp-1">
                      {listing.area ? `${listing.area}, ${listing.location}` : listing.location}
                    </span>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-[var(--color-border-subtle)] grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-[var(--color-text-muted)]">Monthly Rent</p>
                      <p className="text-sm font-bold text-[var(--color-accent)] mt-0.5">
                        {formatCurrency(listing.rent)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--color-text-muted)]">Deposit</p>
                      <p className="text-sm font-semibold text-[var(--color-text-primary)] mt-0.5">
                        {formatCurrency(listing.deposit)}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-5 pt-4 border-t border-[var(--color-border-subtle)] flex items-center gap-2">
                    <Link href={`/listings/${listing.id}`} className="flex-1">
                      <Button variant="outline" size="sm" className="w-full gap-1.5">
                        <Eye size={13} />
                        View
                      </Button>
                    </Link>
                    <Link href={`/listings/${listing.id}/edit`} className="flex-1">
                      <Button variant="secondary" size="sm" className="w-full gap-1.5">
                        <Pencil size={13} />
                        Edit
                      </Button>
                    </Link>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Delete ${listing.title}`}
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(listing);
                      }}
                      className="text-red-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200 px-2.5"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <DeleteListingDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        listingTitle={deleteTarget?.title || ""}
        deleting={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
