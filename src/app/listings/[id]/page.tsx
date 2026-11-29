import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Users,
  ShieldCheck,
  Utensils,
  Cigarette,
  Home,
  Sparkles,
  Flag,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SaveListingButton } from "@/components/listings/save-listing-button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatCurrency, formatDate, getInitials } from "@/lib/utils";
import type { ListingPhoto } from "@/lib/types";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PageProps {
  params: Promise<{ id: string }>;
}

const ROOM_TYPE_LABELS: Record<string, string> = {
  private: "Private Room",
  shared: "Shared Room",
  entire_flat: "Entire Flat",
};

const FURNISHED_LABELS: Record<string, string> = {
  furnished: "Furnished",
  semi_furnished: "Semi-furnished",
  unfurnished: "Unfurnished",
};

function formatPreferenceLabel(value: string | null): string {
  if (!value || value === "no_preference") return "No preference";
  return value.replace(/_/g, " ");
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    return { title: "Listing Not Found" };
  }

  const supabase = await createClient();
  const { data: listing } = await supabase
    .from("listings")
    .select("title, location")
    .eq("id", id)
    .maybeSingle();

  if (!listing) {
    return { title: "Listing Not Found" };
  }

  return {
    title: listing.title,
    description: `${listing.title} in ${listing.location} on LIVORA.`,
  };
}

export default async function ListingDetailPage({ params }: PageProps) {
  const { id } = await params;

  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: listing, error } = await supabase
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
      listing_photos(id, url, "order")
    `)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Listing detail query error:", error.code, error.message);
    return (
      <>
        <Navbar />
        <main className="min-h-screen bg-[var(--color-background)] pt-16">
          <div className="max-w-3xl mx-auto px-6 py-16">
            <div className="rounded-[16px] border border-red-200 bg-red-50 p-8 text-center">
              <h1 className="text-lg font-semibold text-red-700 mb-2">
                Unable to load listing
              </h1>
              <p className="text-sm text-red-600 mb-6">
                Something went wrong while loading this listing. Please try again.
              </p>
              <Link href="/listings">
                <Button variant="outline" size="sm">Back to Listings</Button>
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  if (!listing) {
    notFound();
  }

  const [{ data: hostProfile }, savedLookup] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, avatar_url, occupation, bio")
      .eq("user_id", listing.user_id)
      .maybeSingle(),
    user
      ? supabase
        .from("saved_listings")
        .select("id")
        .eq("user_id", user.id)
        .eq("listing_id", listing.id)
        .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const initialSaved = Boolean(savedLookup.data);

  const photos = [...((listing.listing_photos || []) as ListingPhoto[])].sort(
    (a, b) => a.order - b.order
  );
  const heroPhoto = photos[0];
  const extraPhotos = photos.slice(1);
  const isOwner = user?.id === listing.user_id;

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-5xl mx-auto px-6 py-10">
          {/* Top navigation */}
          <div className="flex items-center justify-between gap-4 mb-6">
            <Link
              href="/listings"
              className="inline-flex items-center gap-2 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
            >
              <ArrowLeft size={16} />
              <span>Back to Listings</span>
            </Link>

            <div className="flex items-center gap-3">
              {isOwner && (
                <Badge variant={listing.status === "active" ? "success" : "warning"}>
                  {listing.status === "active" ? "Your Listing · Active" : `Your Listing · ${listing.status}`}
                </Badge>
              )}
              <SaveListingButton
                listingId={listing.id}
                initialSaved={initialSaved}
                isAuthenticated={Boolean(user)}
                redirectTo={`/listings/${listing.id}`}
                variant="button"
              />
            </div>
          </div>

          {/* Photo Gallery */}
          <div className="mb-8 space-y-3">
            <div className="aspect-[16/9] max-h-[460px] w-full rounded-[16px] overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface-secondary)] relative">
              {heroPhoto ? (
                <Image
                  src={heroPhoto.url}
                  alt={listing.title}
                  fill
                  priority
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 1024px"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[var(--color-text-muted)]">
                  <div className="w-14 h-14 rounded-2xl bg-[var(--color-plum-100)] flex items-center justify-center">
                    <Home size={24} className="text-[var(--color-accent)]" />
                  </div>
                  <p className="text-sm">No photos uploaded for this listing</p>
                </div>
              )}
            </div>

            {extraPhotos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {extraPhotos.map((photo, index) => (
                  <div
                    key={photo.id}
                    className="aspect-[4/3] rounded-[12px] overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface-secondary)] relative"
                  >
                    <Image
                      src={photo.url}
                      alt={`${listing.title} photo ${index + 2}`}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 50vw, 250px"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left: Listing Details */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{ROOM_TYPE_LABELS[listing.room_type] || listing.room_type}</Badge>
                  <Badge variant="outline">
                    {FURNISHED_LABELS[listing.furnished] || listing.furnished}
                  </Badge>
                </div>

                <h1 className="text-2xl sm:text-3xl font-bold text-[var(--color-text-primary)]">
                  {listing.title}
                </h1>

                <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
                  <MapPin size={16} className="text-[var(--color-accent)] shrink-0" />
                  <span>
                    {listing.area ? `${listing.area}, ${listing.location}` : listing.location}
                  </span>
                </div>

                <div className="pt-2 border-t border-[var(--color-border-subtle)] grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <p className="text-xs text-[var(--color-text-muted)]">Monthly Rent</p>
                    <p className="text-base font-bold text-[var(--color-accent)]">
                      {formatCurrency(listing.rent)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--color-text-muted)]">Deposit</p>
                    <p className="text-base font-semibold text-[var(--color-text-primary)]">
                      {formatCurrency(listing.deposit)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--color-text-muted)]">Available From</p>
                    <p className="text-sm font-medium text-[var(--color-text-primary)] flex items-center gap-1 mt-0.5">
                      <Calendar size={13} className="text-[var(--color-text-muted)]" />
                      <span>{formatDate(listing.available_from)}</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[var(--color-text-muted)]">Occupants</p>
                    <p className="text-sm font-medium text-[var(--color-text-primary)] flex items-center gap-1 mt-0.5">
                      <Users size={13} className="text-[var(--color-text-muted)]" />
                      <span>
                        {listing.total_occupants} occupant{listing.total_occupants !== 1 ? "s" : ""}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 space-y-3">
                <h2 className="text-base font-semibold">About this space</h2>
                <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed whitespace-pre-line">
                  {listing.description}
                </p>
              </div>

              {/* Amenities */}
              {listing.amenities && listing.amenities.length > 0 && (
                <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 space-y-3">
                  <h2 className="text-base font-semibold">Amenities</h2>
                  <div className="flex flex-wrap gap-2">
                    {listing.amenities.map((amenity: string) => (
                      <Badge key={amenity} variant="neutral" className="capitalize">
                        {amenity}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Roommate Preferences */}
              <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 space-y-4">
                <h2 className="text-base font-semibold">Roommate Preferences</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-center gap-3 rounded-[12px] bg-[var(--color-surface-secondary)] p-3.5">
                    <Utensils size={16} className="text-[var(--color-accent)] shrink-0" />
                    <div>
                      <p className="text-xs text-[var(--color-text-muted)]">Food Preference</p>
                      <p className="text-sm font-medium capitalize">
                        {formatPreferenceLabel(listing.preferred_food)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 rounded-[12px] bg-[var(--color-surface-secondary)] p-3.5">
                    <Cigarette size={16} className="text-[var(--color-accent)] shrink-0" />
                    <div>
                      <p className="text-xs text-[var(--color-text-muted)]">Smoking</p>
                      <p className="text-sm font-medium capitalize">
                        {formatPreferenceLabel(listing.preferred_smoking)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Host & Privacy Card */}
            <div className="space-y-4">
              <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 space-y-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                  Listed By
                </h2>

                <div className="flex items-center gap-3">
                  <Avatar className="w-12 h-12">
                    <AvatarImage src={hostProfile?.avatar_url || undefined} />
                    <AvatarFallback>
                      {getInitials(hostProfile?.full_name || "LIVORA Host")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[var(--color-text-primary)] truncate">
                      {hostProfile?.full_name || "LIVORA Member"}
                    </p>
                    {hostProfile?.occupation && (
                      <p className="text-xs text-[var(--color-text-muted)] truncate">
                        {hostProfile.occupation}
                      </p>
                    )}
                  </div>
                </div>

                {hostProfile?.bio && (
                  <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed line-clamp-4">
                    {hostProfile.bio}
                  </p>
                )}

                <div className="rounded-[12px] bg-[var(--color-plum-50)] border border-[var(--color-plum-200)] p-3.5 flex items-start gap-2.5">
                  <ShieldCheck size={16} className="text-[var(--color-accent)] mt-0.5 shrink-0" />
                  <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                    Exact street address and personal contact details stay private until mutual consent.
                  </p>
                </div>

                {isOwner ? (
                  <div className="space-y-2.5">
                    <Link href={`/listings/${listing.id}/edit`} className="block">
                      <Button className="w-full">Edit Listing</Button>
                    </Link>
                    <Link href="/my-listings" className="block">
                      <Button variant="outline" className="w-full">
                        My Listings
                      </Button>
                    </Link>
                  </div>
                ) : user ? (
                  <div className="space-y-2.5">
                    <Link href="/discover" className="block">
                      <Button className="w-full gap-2">
                        <Sparkles size={15} />
                        Discover Compatible Matches
                      </Button>
                    </Link>
                    <Link href="/listings" className="block">
                      <Button variant="outline" className="w-full">
                        More Listings
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <Link href="/auth/signup" className="block">
                      <Button className="w-full">Sign Up to Connect</Button>
                    </Link>
                    <Link href="/auth/login" className="block">
                      <Button variant="outline" className="w-full">Log In</Button>
                    </Link>
                  </div>
                )}

                <p className="text-[11px] text-[var(--color-text-muted)] text-center">
                  Posted {formatDate(listing.created_at)}
                </p>

                {!isOwner && (
                  <div className="pt-2 border-t border-[var(--color-border-light)] text-center">
                    <Link
                      href={`/report?type=listing&id=${listing.id}`}
                      className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-error)] transition-colors"
                    >
                      <Flag size={12} />
                      Report this listing
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
