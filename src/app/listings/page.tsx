import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { ListingFilters } from "@/components/listings/listing-filters";
import { ListingGrid } from "@/components/listings/listing-grid";
import { createClient } from "@/lib/supabase/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Browse Listings",
  description: "Find available rooms and flats near you on LIVORA.",
};

interface PageProps {
  searchParams: Promise<{
    location?: string;
    min?: string;
    max?: string;
    type?: string;
    furnished?: string;
  }>;
}

export default async function ListingsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("listings")
    .select(`
      *,
      listing_photos(url, "order")
    `)
    .eq("status", "active")
    .order("created_at", { ascending: false });

  if (params.min) {
    const minRent = Number.parseInt(params.min, 10);
    if (!Number.isNaN(minRent)) query = query.gte("rent", minRent);
  }
  if (params.max) {
    const maxRent = Number.parseInt(params.max, 10);
    if (!Number.isNaN(maxRent)) query = query.lte("rent", maxRent);
  }
  if (params.type) query = query.eq("room_type", params.type);
  if (params.furnished) query = query.eq("furnished", params.furnished);
  if (params.location) {
    const loc = params.location.trim().replace(/[(),]/g, "");
    if (loc) {
      query = query.or(`location.ilike.%${loc}%,area.ilike.%${loc}%`);
    }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: listings, error } = await query.limit(48);

  if (error) {
    console.error("Listings query error:", error.code, error.message);
  }

  let savedListingIds: string[] = [];
  if (user && listings && listings.length > 0) {
    const { data: savedRows, error: savedError } = await supabase
      .from("saved_listings")
      .select("listing_id")
      .eq("user_id", user.id)
      .in(
        "listing_id",
        listings.map((item) => item.id)
      );

    if (savedError) {
      console.error("Saved listings lookup error:", savedError.code, savedError.message);
    } else if (savedRows) {
      savedListingIds = savedRows.map((row) => row.listing_id);
    }
  }

  const filterSearch = new URLSearchParams();
  if (params.location) filterSearch.set("location", params.location);
  if (params.min) filterSearch.set("min", params.min);
  if (params.max) filterSearch.set("max", params.max);
  if (params.type) filterSearch.set("type", params.type);
  if (params.furnished) filterSearch.set("furnished", params.furnished);
  const querySuffix = filterSearch.toString();
  const currentPath = querySuffix ? `/listings?${querySuffix}` : "/listings";

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-7xl mx-auto px-6 py-12">
          <div className="mb-8">
            <h1 className="text-3xl font-bold mb-1">Available Rooms & Flats</h1>
            <p className="text-[var(--color-text-muted)]">
              {listings?.length ?? 0} listing{listings?.length !== 1 ? "s" : ""} found
              {params.location ? ` near "${params.location}"` : ""}
            </p>
          </div>

          <div className="flex flex-col lg:flex-row gap-8">
            <aside className="lg:w-72 shrink-0">
              <ListingFilters currentParams={params} />
            </aside>
            <div className="flex-1 min-w-0">
              <ListingGrid
                listings={listings ?? []}
                error={!!error}
                savedListingIds={savedListingIds}
                isAuthenticated={Boolean(user)}
                redirectTo={currentPath}
              />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
