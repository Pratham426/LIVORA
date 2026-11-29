import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

export const LISTING_AMENITIES = [
  "WiFi",
  "AC",
  "Geyser",
  "Washing Machine",
  "Parking",
  "Power Backup",
  "Security",
  "Gym",
  "Swimming Pool",
  "Modular Kitchen",
  "Balcony",
  "Garden",
] as const;

export const ALLOWED_LISTING_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_LISTING_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB (matches listing-photos bucket)
export const MAX_LISTING_PHOTOS = 8;

export const listingFormSchema = z.object({
  title: z.string().trim().min(10, "Title must be at least 10 characters").max(100, "Title must be at most 100 characters"),
  description: z.string().trim().min(20, "Description must be at least 20 characters").max(2000, "Description must be at most 2000 characters"),
  rent: z.coerce.number().min(1000, "Enter a valid rent amount (minimum ₹1,000)"),
  deposit: z.coerce.number().min(0, "Deposit cannot be negative"),
  location: z.string().trim().min(3, "Location required"),
  area: z.string().optional(),
  room_type: z.enum(["private", "shared", "entire_flat"]),
  total_occupants: z.coerce.number().min(1, "At least 1 occupant").max(20, "Maximum 20 occupants"),
  available_from: z.string().min(1, "Required"),
  furnished: z.enum(["furnished", "semi_furnished", "unfurnished"]),
  preferred_food: z.enum(["vegetarian", "non_vegetarian", "vegan", "no_preference"]).optional(),
  preferred_smoking: z.enum(["non_smoker", "smoker", "outdoor_only", "no_preference"]).optional(),
  status: z.enum(["active", "paused"]).optional(),
});

export type ListingFormData = z.infer<typeof listingFormSchema>;

/**
 * Validates a listing photo file against the live `listing-photos` bucket limits.
 * Returns null if valid, or a user-facing error message.
 */
export function validateListingPhotoFile(file: File): string | null {
  if (!ALLOWED_LISTING_PHOTO_TYPES.includes(file.type as (typeof ALLOWED_LISTING_PHOTO_TYPES)[number])) {
    return `"${file.name}" must be a JPEG, PNG, or WebP image.`;
  }
  if (file.size > MAX_LISTING_PHOTO_BYTES) {
    return `"${file.name}" exceeds the 5 MB file size limit.`;
  }
  return null;
}

export function getSafePhotoExtension(fileName: string): string {
  const rawExt = fileName.split(".").pop()?.toLowerCase();
  if (rawExt && ["jpg", "jpeg", "png", "webp"].includes(rawExt)) {
    return rawExt;
  }
  return "jpg";
}

export function extractErrorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    const msg = (err as { message: unknown }).message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  return fallback;
}

/**
 * Safely deletes a listing and all of its associated storage objects and photo records.
 * 1. Confirms authenticated ownership and fetches authoritative storage paths from DB.
 * 2. Removes storage objects ONLY after confirming DB ownership.
 * 3. Deletes the listing row (which cascades to public.listing_photos) scoped by user_id.
 */
export async function deleteOwnedListingWithPhotos(
  supabase: SupabaseClient,
  listingId: string
): Promise<void> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    throw new Error("You must be signed in to delete a listing.");
  }

  const { data: ownedListing, error: verifyError } = await supabase
    .from("listings")
    .select("id, user_id, listing_photos(id, storage_path)")
    .eq("id", listingId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (verifyError) {
    throw verifyError;
  }
  if (!ownedListing) {
    throw new Error("Listing not found or you do not have permission to delete it.");
  }

  const photoRows = (ownedListing.listing_photos || []) as Array<{ id: string; storage_path: string | null }>;
  const storagePaths = photoRows
    .map((p) => p.storage_path)
    .filter((p): p is string => Boolean(p && p.startsWith(`${user.id}/`)));

  if (storagePaths.length > 0) {
    const { error: storageRemoveError } = await supabase.storage
      .from("listing-photos")
      .remove(storagePaths);

    if (storageRemoveError) {
      throw new Error(`Failed to remove listing photos from storage: ${storageRemoveError.message}`);
    }
  }

  const { data: deletedRows, error: deleteError } = await supabase
    .from("listings")
    .delete()
    .eq("id", listingId)
    .eq("user_id", user.id)
    .select("id");

  if (deleteError) {
    throw deleteError;
  }
  if (!deletedRows || deletedRows.length === 0) {
    throw new Error("Listing could not be deleted. Please try again.");
  }
}
