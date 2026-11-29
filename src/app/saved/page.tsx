import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { SavedListingsClient } from "@/components/listings/saved-listings-client";
import type { SavedListing } from "@/lib/types";

export const metadata: Metadata = {
  title: "Saved Rooms",
  description: "View and manage your saved rooms and flats on LIVORA.",
};

export default async function SavedListingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login?redirect=/saved");
  }

  const { data: savedRows, error } = await supabase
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

  if (error) {
    console.error("Saved listings query error:", error.code, error.message);
  }

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-7xl mx-auto px-6 py-12">
          <SavedListingsClient
            initialSavedListings={(savedRows || []) as unknown as SavedListing[]}
            initialError={
              error ? "Failed to load your saved rooms. Please try again." : null
            }
          />
        </div>
      </main>
      <Footer />
    </>
  );
}
