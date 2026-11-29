import { redirect, notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { EditListingForm } from "@/components/listings/edit-listing-form";
import type { Listing } from "@/lib/types";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Edit Listing",
  description: "Update your room or flat listing on LIVORA.",
};

export default async function EditListingPage({ params }: PageProps) {
  const { id } = await params;

  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/auth/login?redirect=${encodeURIComponent(`/listings/${id}/edit`)}`);
  }

  // Strictly scope query to the authenticated owner so another user's
  // unpublished or private listing is never fetched or exposed.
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
      updated_at,
      listing_photos(id, listing_id, url, storage_path, "order", created_at)
    `)
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Edit listing fetch error:", error.code, error.message);
    return (
      <>
        <Navbar />
        <main className="min-h-screen bg-[var(--color-background)] pt-16">
          <div className="max-w-2xl mx-auto px-4 py-16 text-center">
            <div className="rounded-[14px] border border-red-200 bg-red-50 p-8">
              <h1 className="text-lg font-semibold text-red-700 mb-2">
                Unable to load listing for editing
              </h1>
              <p className="text-sm text-red-600">
                Please return to My Listings and try again.
              </p>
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

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-2xl mx-auto px-4 py-10">
          <EditListingForm listing={listing as Listing} />
        </div>
      </main>
      <Footer />
    </>
  );
}
