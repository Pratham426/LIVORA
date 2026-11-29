import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { MyListingsClient } from "@/components/listings/my-listings-client";
import type { Listing } from "@/lib/types";

export const metadata: Metadata = {
  title: "My Listings",
  description: "Manage your posted rooms and flat listings on LIVORA.",
};

export default async function MyListingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login?redirect=/my-listings");
  }

  const { data: listings, error } = await supabase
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

  if (error) {
    console.error("My listings query error:", error.code, error.message);
  }

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-7xl mx-auto px-6 py-12">
          <MyListingsClient
            initialListings={(listings || []) as Listing[]}
            initialError={error ? "Could not load your listings. Please try again." : null}
          />
        </div>
      </main>
      <Footer />
    </>
  );
}
