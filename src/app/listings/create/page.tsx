"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Upload, X } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Navbar } from "@/components/layout/navbar";
import { createClient } from "@/lib/supabase/client";
import {
  LISTING_AMENITIES as AMENITIES,
  MAX_LISTING_PHOTOS,
  listingFormSchema as schema,
  validateListingPhotoFile,
  getSafePhotoExtension,
  extractErrorMessage,
  type ListingFormData as FormData,
} from "@/lib/listings-config";

export default function CreateListingPage() {
  const router = useRouter();
  const supabase = createClient();
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdListingId, setCreatedListingId] = useState<string | null>(null);
  const [uploadedPhotoPaths, setUploadedPhotoPaths] = useState<string[]>([]);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { deposit: 0, total_occupants: 2 },
  });

  function toggleAmenity(a: string) {
    setSelectedAmenities((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  }

  function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    setError(null);
    const remaining = MAX_LISTING_PHOTOS - photos.length;
    if (remaining <= 0) {
      setError(`Maximum ${MAX_LISTING_PHOTOS} photos allowed.`);
      return;
    }

    const errorsList: string[] = [];
    const valid: File[] = [];
    for (const file of files) {
      const msg = validateListingPhotoFile(file);
      if (msg) {
        errorsList.push(msg);
        continue;
      }
      if (valid.length >= remaining) {
        errorsList.push(`Only ${MAX_LISTING_PHOTOS} photos total are allowed.`);
        break;
      }
      valid.push(file);
    }

    if (errorsList.length > 0) setError(errorsList.join(" "));
    if (valid.length > 0) {
      setPhotos((prev) => [...prev, ...valid]);
      const urls = valid.map((f) => URL.createObjectURL(f));
      setPhotoUrls((prev) => [...prev, ...urls]);
    }
  }

  function removePhoto(index: number) {
    if (photoUrls[index]) URL.revokeObjectURL(photoUrls[index]);
    setPhotos((prev) => prev.filter((_, i) => i !== index));
    setPhotoUrls((prev) => prev.filter((_, i) => i !== index));
  }

  async function onSubmit(data: FormData) {
    setSubmitting(true);
    setError(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Reuse already-created listing ID if retrying after a partial photo upload failure
      let listingId = createdListingId;

      if (!listingId) {
        const { data: listing, error: listingError } = await supabase
          .from("listings")
          .insert({
            user_id: user.id,
            title: data.title,
            description: data.description,
            rent: data.rent,
            deposit: data.deposit,
            location: data.location,
            area: data.area?.trim() || null,
            room_type: data.room_type,
            total_occupants: data.total_occupants,
            available_from: data.available_from,
            furnished: data.furnished,
            preferred_food: data.preferred_food || null,
            preferred_smoking: data.preferred_smoking || null,
            amenities: selectedAmenities.map((a) => a.toLowerCase()),
            status: "active",
          })
          .select("id")
          .single();

        if (listingError) throw listingError;
        if (!listing?.id) throw new Error("Listing creation did not return a listing ID.");

        listingId = listing.id;
        setCreatedListingId(listingId);
      }

      // Upload photos and fail clearly if any storage upload or DB record insert fails
      if (photos.length > 0) {
        const alreadyUploaded = new Set(uploadedPhotoPaths);
        const newlyUploaded: string[] = [];

        const uploadResults = await Promise.all(
          photos.map(async (photo, index) => {
            const ext = getSafePhotoExtension(photo.name);
            const path = `${user.id}/${listingId}/${index}.${ext}`;

            if (alreadyUploaded.has(path)) {
              return { ok: true as const };
            }

            const { error: uploadError } = await supabase.storage
              .from("listing-photos")
              .upload(path, photo, { upsert: true });

            if (uploadError) {
              return {
                ok: false as const,
                reason: `Photo "${photo.name}" failed to upload: ${uploadError.message}`,
              };
            }

            const { data: { publicUrl } } = supabase.storage
              .from("listing-photos")
              .getPublicUrl(path);

            const { error: photoInsertError } = await supabase
              .from("listing_photos")
              .insert({
                listing_id: listingId,
                url: publicUrl,
                storage_path: path,
                order: index,
              });

            if (photoInsertError) {
              return {
                ok: false as const,
                reason: `Photo "${photo.name}" uploaded but failed to save record: ${photoInsertError.message}`,
              };
            }

            newlyUploaded.push(path);
            return { ok: true as const };
          })
        );

        if (newlyUploaded.length > 0) {
          setUploadedPhotoPaths((prev) => Array.from(new Set([...prev, ...newlyUploaded])));
        }

        const failedUploads = uploadResults.filter((r) => !r.ok);
        if (failedUploads.length > 0) {
          throw new Error(
            `${failedUploads.map((f) => f.reason).join(" ")} Your listing draft was saved; please retry publishing the photos.`
          );
        }
      }

      router.push(`/listings/${listingId}`);
    } catch (err: unknown) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-2xl mx-auto px-4 py-10">
          <div className="mb-8 flex items-center gap-3">
            <Link href="/my-listings">
              <button className="p-1.5 rounded-lg hover:bg-[var(--color-surface-secondary)] transition-colors">
                <ArrowLeft size={18} className="text-[var(--color-text-secondary)]" />
              </button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">Create Listing</h1>
              <p className="text-sm text-[var(--color-text-muted)] mt-0.5">
                List your room or flat on LIVORA
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Basic Details */}
            <div className="bg-white rounded-[14px] border border-[var(--color-border)] p-6 space-y-5">
              <h2 className="text-base font-semibold">Basic Details</h2>

              <div className="space-y-1.5">
                <Label htmlFor="title">Listing Title</Label>
                <Input id="title" placeholder="Cozy private room in Koramangala with balcony" {...register("title")} />
                {errors.title && <p className="text-xs text-red-500">{errors.title.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  className="min-h-[120px]"
                  placeholder="Describe your space, the neighbourhood, house rules, what's included in rent…"
                  {...register("description")}
                />
                {errors.description && <p className="text-xs text-red-500">{errors.description.message}</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="rent">Monthly Rent (₹)</Label>
                  <Input id="rent" type="number" placeholder="12000" {...register("rent")} />
                  {errors.rent && <p className="text-xs text-red-500">{errors.rent.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="deposit">Security Deposit (₹)</Label>
                  <Input id="deposit" type="number" placeholder="24000" {...register("deposit")} />
                  {errors.deposit && <p className="text-xs text-red-500">{errors.deposit.message}</p>}
                </div>
              </div>
            </div>

            {/* Location */}
            <div className="bg-white rounded-[14px] border border-[var(--color-border)] p-6 space-y-5">
              <h2 className="text-base font-semibold">Location</h2>
              <p className="text-xs text-[var(--color-text-muted)] -mt-3">
                Exact address is kept private and only shared after a successful match.
              </p>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="location">City</Label>
                  <Input id="location" placeholder="Bangalore" {...register("location")} />
                  {errors.location && <p className="text-xs text-red-500">{errors.location.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="area">Area / Locality</Label>
                  <Input id="area" placeholder="Koramangala, 5th Block" {...register("area")} />
                </div>
              </div>
            </div>

            {/* Room Details */}
            <div className="bg-white rounded-[14px] border border-[var(--color-border)] p-6 space-y-5">
              <h2 className="text-base font-semibold">Room Details</h2>

              <div className="space-y-1.5">
                <Label>Room Type</Label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: "private", label: "Private Room" },
                    { value: "shared", label: "Shared Room" },
                    { value: "entire_flat", label: "Entire Flat" },
                  ].map((opt) => (
                    <label
                      key={opt.value}
                      className="flex items-center justify-center gap-2 border border-[var(--color-border)] rounded-[10px] px-3 py-2.5 text-sm cursor-pointer has-[:checked]:border-[var(--color-accent)] has-[:checked]:bg-[var(--color-plum-50)] transition-colors"
                    >
                      <input type="radio" value={opt.value} {...register("room_type")} className="sr-only" />
                      {opt.label}
                    </label>
                  ))}
                </div>
                {errors.room_type && <p className="text-xs text-red-500">Please select a room type</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="total_occupants">Number of Occupants</Label>
                  <Input id="total_occupants" type="number" min={1} {...register("total_occupants")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="available_from">Available From</Label>
                  <Input id="available_from" type="date" {...register("available_from")} />
                  {errors.available_from && <p className="text-xs text-red-500">{errors.available_from.message}</p>}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Furnished Status</Label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: "furnished", label: "Furnished" },
                    { value: "semi_furnished", label: "Semi" },
                    { value: "unfurnished", label: "Unfurnished" },
                  ].map((opt) => (
                    <label
                      key={opt.value}
                      className="flex items-center justify-center border border-[var(--color-border)] rounded-[10px] px-3 py-2.5 text-sm cursor-pointer has-[:checked]:border-[var(--color-accent)] has-[:checked]:bg-[var(--color-plum-50)] transition-colors"
                    >
                      <input type="radio" value={opt.value} {...register("furnished")} className="sr-only" />
                      {opt.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Amenities */}
            <div className="bg-white rounded-[14px] border border-[var(--color-border)] p-6 space-y-4">
              <h2 className="text-base font-semibold">Amenities</h2>
              <div className="flex flex-wrap gap-2">
                {AMENITIES.map((amenity) => (
                  <button
                    key={amenity}
                    type="button"
                    onClick={() => toggleAmenity(amenity)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                      selectedAmenities.includes(amenity)
                        ? "border-[var(--color-accent)] bg-[var(--color-plum-100)] text-[var(--color-accent)]"
                        : "border-[var(--color-border)] bg-white text-[var(--color-text-secondary)]"
                    }`}
                  >
                    {amenity}
                  </button>
                ))}
              </div>
            </div>

            {/* Roommate Preferences */}
            <div className="bg-white rounded-[14px] border border-[var(--color-border)] p-6 space-y-5">
              <h2 className="text-base font-semibold">Preferred Roommate</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="preferred_food">Food Preference</Label>
                  <select
                    id="preferred_food"
                    {...register("preferred_food", {
                      setValueAs: (v: string) => (v === "" ? undefined : v),
                    })}
                    className="flex h-10 w-full rounded-[10px] border border-[var(--color-border)] bg-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
                  >
                    <option value="">No preference</option>
                    <option value="vegetarian">Vegetarian</option>
                    <option value="non_vegetarian">Non-vegetarian</option>
                    <option value="vegan">Vegan</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="preferred_smoking">Smoking</Label>
                  <select
                    id="preferred_smoking"
                    {...register("preferred_smoking", {
                      setValueAs: (v: string) => (v === "" ? undefined : v),
                    })}
                    className="flex h-10 w-full rounded-[10px] border border-[var(--color-border)] bg-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
                  >
                    <option value="">No preference</option>
                    <option value="non_smoker">Non-smoker</option>
                    <option value="outdoor_only">Outdoor only</option>
                    <option value="smoker">Smoker ok</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Photos */}
            <div className="bg-white rounded-[14px] border border-[var(--color-border)] p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold">Photos</h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Upload up to 8 photos. Max 5MB per image.
                </p>
              </div>

              <div className="grid grid-cols-4 gap-3">
                {photoUrls.map((url, index) => (
                  <div key={index} className="relative aspect-square rounded-[10px] overflow-hidden border border-[var(--color-border)]">
                    <Image src={url} alt="" fill unoptimized className="object-cover" sizes="160px" />
                    <button
                      type="button"
                      onClick={() => removePhoto(index)}
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 flex items-center justify-center hover:bg-black/80 transition-colors"
                    >
                      <X size={12} className="text-white" />
                    </button>
                  </div>
                ))}

                {photoUrls.length < 8 && (
                  <label className="aspect-square rounded-[10px] border-2 border-dashed border-[var(--color-border)] flex flex-col items-center justify-center cursor-pointer hover:border-[var(--color-plum-300)] hover:bg-[var(--color-plum-50)] transition-colors">
                    <Upload size={18} className="text-[var(--color-text-muted)] mb-1" />
                    <span className="text-xs text-[var(--color-text-muted)]">Add</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      className="sr-only"
                      onChange={handlePhotoSelect}
                    />
                  </label>
                )}
              </div>
            </div>

            {error && (
              <div className="rounded-[10px] bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              <Link href="/dashboard" className="flex-1">
                <Button type="button" variant="outline" className="w-full">Cancel</Button>
              </Link>
              <Button type="submit" className="flex-2 flex-1" size="lg" loading={submitting}>
                Publish Listing
              </Button>
            </div>
          </form>
        </div>
      </main>
    </>
  );
}
