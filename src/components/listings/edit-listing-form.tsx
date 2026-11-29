"use client";

import { useState, useMemo, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  Trash2,
  Upload,
  X,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DeleteListingDialog } from "@/components/listings/delete-listing-dialog";
import { createClient } from "@/lib/supabase/client";
import {
  LISTING_AMENITIES,
  MAX_LISTING_PHOTOS,
  listingFormSchema,
  validateListingPhotoFile,
  getSafePhotoExtension,
  deleteOwnedListingWithPhotos,
  extractErrorMessage,
  type ListingFormData,
} from "@/lib/listings-config";
import type { Listing, ListingPhoto } from "@/lib/types";

type PhotoSlot =
  | {
      kind: "existing";
      id: string;
      url: string;
      storage_path: string;
    }
  | {
      kind: "new";
      tempId: string;
      file: File;
      previewUrl: string;
    };

interface EditListingFormProps {
  listing: Listing;
}

export function EditListingForm({ listing }: EditListingFormProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);

  const initialPhotos: PhotoSlot[] = [...(listing.listing_photos || [])]
    .sort((a: ListingPhoto, b: ListingPhoto) => a.order - b.order)
    .map((p) => ({
      kind: "existing" as const,
      id: p.id,
      url: p.url,
      storage_path: p.storage_path || "",
    }));

  const [photoSlots, setPhotoSlots] = useState<PhotoSlot[]>(initialPhotos);
  const [removedExistingIds, setRemovedExistingIds] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(() =>
    LISTING_AMENITIES.filter((amenity) =>
      (listing.amenities || []).some((a) => a.toLowerCase() === amenity.toLowerCase())
    )
  );

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ListingFormData>({
    resolver: zodResolver(listingFormSchema),
    defaultValues: {
      title: listing.title,
      description: listing.description,
      rent: listing.rent,
      deposit: listing.deposit,
      location: listing.location,
      area: listing.area || "",
      room_type: listing.room_type,
      total_occupants: listing.total_occupants,
      available_from: listing.available_from.slice(0, 10),
      furnished: listing.furnished,
      preferred_food: listing.preferred_food || undefined,
      preferred_smoking: listing.preferred_smoking || undefined,
      status: listing.status === "paused" ? "paused" : "active",
    },
  });

  function toggleAmenity(amenity: string) {
    setSelectedAmenities((prev) =>
      prev.includes(amenity) ? prev.filter((x) => x !== amenity) : [...prev, amenity]
    );
  }

  function handleAddPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    setPhotoError(null);
    const remainingSlots = MAX_LISTING_PHOTOS - photoSlots.length;
    if (remainingSlots <= 0) {
      setPhotoError(`Maximum ${MAX_LISTING_PHOTOS} photos allowed.`);
      return;
    }

    const errorsList: string[] = [];
    const validSlots: PhotoSlot[] = [];

    for (const file of files) {
      const validationMsg = validateListingPhotoFile(file);
      if (validationMsg) {
        errorsList.push(validationMsg);
        continue;
      }
      if (validSlots.length >= remainingSlots) {
        errorsList.push(`Only ${MAX_LISTING_PHOTOS} photos total are allowed.`);
        break;
      }
      validSlots.push({
        kind: "new",
        tempId: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (errorsList.length > 0) {
      setPhotoError(errorsList.join(" "));
    }
    if (validSlots.length > 0) {
      setPhotoSlots((prev) => [...prev, ...validSlots]);
    }
  }

  function triggerReplacePhoto(index: number) {
    setReplacingIndex(index);
    replaceInputRef.current?.click();
  }

  function handleReplaceFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    const targetIdx = replacingIndex;
    setReplacingIndex(null);

    if (!file || targetIdx === null || targetIdx < 0 || targetIdx >= photoSlots.length) {
      return;
    }

    setPhotoError(null);
    const validationMsg = validateListingPhotoFile(file);
    if (validationMsg) {
      setPhotoError(validationMsg);
      return;
    }

    const currentSlot = photoSlots[targetIdx];
    if (currentSlot.kind === "existing") {
      setRemovedExistingIds((prev) =>
        prev.includes(currentSlot.id) ? prev : [...prev, currentSlot.id]
      );
    } else {
      URL.revokeObjectURL(currentSlot.previewUrl);
    }

    const replacement: PhotoSlot = {
      kind: "new",
      tempId: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
    };

    setPhotoSlots((prev) => prev.map((s, idx) => (idx === targetIdx ? replacement : s)));
  }

  function handleRemovePhoto(index: number) {
    setPhotoError(null);
    const target = photoSlots[index];
    if (!target) return;

    if (target.kind === "existing") {
      setRemovedExistingIds((prev) =>
        prev.includes(target.id) ? prev : [...prev, target.id]
      );
    } else {
      URL.revokeObjectURL(target.previewUrl);
    }

    setPhotoSlots((prev) => prev.filter((_, idx) => idx !== index));
  }

  function movePhoto(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= photoSlots.length) return;
    setPhotoSlots((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
  }

  async function onSubmit(data: ListingFormData) {
    setSubmitting(true);
    setSubmitError(null);
    setSuccessMessage(null);
    setPhotoError(null);

    const newlyUploadedPaths: string[] = [];

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("You must be signed in to update this listing.");

      // 1. Update listing scoped strictly to authenticated owner
      const { data: updatedListing, error: updateError } = await supabase
        .from("listings")
        .update({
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
          status: data.status || "active",
        })
        .eq("id", listing.id)
        .eq("user_id", user.id)
        .select("id")
        .maybeSingle();

      if (updateError) throw updateError;
      if (!updatedListing) {
        throw new Error("Listing not found or you do not have permission to edit it.");
      }

      // 2. Upload new/replacement photos FIRST so partial failure never deletes existing photos
      const finalizedSlots: PhotoSlot[] = [];

      for (let idx = 0; idx < photoSlots.length; idx++) {
        const slot = photoSlots[idx];
        if (slot.kind === "existing") {
          const { error: orderErr } = await supabase
            .from("listing_photos")
            .update({ order: idx })
            .eq("id", slot.id)
            .eq("listing_id", listing.id);

          if (orderErr) {
            throw new Error(`Failed to update photo order: ${orderErr.message}`);
          }
          finalizedSlots.push(slot);
          continue;
        }

        const ext = getSafePhotoExtension(slot.file.name);
        const path = `${user.id}/${listing.id}/${crypto.randomUUID()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("listing-photos")
          .upload(path, slot.file, { upsert: false });

        if (uploadError) {
          throw new Error(
            `Photo "${slot.file.name}" failed to upload: ${uploadError.message}. Existing photos were preserved.`
          );
        }

        newlyUploadedPaths.push(path);

        const { data: { publicUrl } } = supabase.storage
          .from("listing-photos")
          .getPublicUrl(path);

        const { data: insertedPhoto, error: photoInsertError } = await supabase
          .from("listing_photos")
          .insert({
            listing_id: listing.id,
            url: publicUrl,
            storage_path: path,
            order: idx,
          })
          .select("id, url, storage_path")
          .single();

        if (photoInsertError || !insertedPhoto) {
          // Clean up the newly uploaded orphan storage object we just created
          await supabase.storage.from("listing-photos").remove([path]);
          throw new Error(
            `Photo "${slot.file.name}" failed to save record: ${photoInsertError?.message || "Unknown error"}. Existing photos were preserved.`
          );
        }

        URL.revokeObjectURL(slot.previewUrl);
        finalizedSlots.push({
          kind: "existing",
          id: insertedPhoto.id,
          url: insertedPhoto.url,
          storage_path: insertedPhoto.storage_path || path,
        });
      }

      // 3. Only AFTER all new uploads succeed, verify DB ownership of removed photos and delete them
      if (removedExistingIds.length > 0) {
        const { data: verifiedPhotos, error: verifyError } = await supabase
          .from("listing_photos")
          .select("id, storage_path, listings!inner(user_id)")
          .eq("listing_id", listing.id)
          .eq("listings.user_id", user.id)
          .in("id", removedExistingIds);

        if (verifyError) {
          throw new Error(`Could not verify removed photos: ${verifyError.message}`);
        }

        const verifiedRows = (verifiedPhotos || []) as Array<{
          id: string;
          storage_path: string | null;
        }>;
        const verifiedIds = verifiedRows.map((p) => p.id);
        const verifiedPaths = verifiedRows
          .map((p) => p.storage_path)
          .filter((p): p is string => Boolean(p && p.startsWith(`${user.id}/`)));

        if (verifiedIds.length > 0) {
          const { error: dbDeleteError } = await supabase
            .from("listing_photos")
            .delete()
            .eq("listing_id", listing.id)
            .in("id", verifiedIds);

          if (dbDeleteError) {
            throw new Error(`Failed to remove old photo records: ${dbDeleteError.message}`);
          }

          if (verifiedPaths.length > 0) {
            const { error: storageDeleteError } = await supabase.storage
              .from("listing-photos")
              .remove(verifiedPaths);

            if (storageDeleteError) {
              throw new Error(
                `Listing updated, but old photo cleanup failed: ${storageDeleteError.message}`
              );
            }
          }
        }
      }

      setPhotoSlots(finalizedSlots);
      setRemovedExistingIds([]);
      setSuccessMessage("Listing updated! Redirecting to listing details…");
      router.push(`/listings/${listing.id}`);
      router.refresh();
    } catch (err) {
      // Keep UI state consistent with any newly uploaded slots already committed,
      // and avoid losing removed photos on partial failure.
      setSubmitError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      await deleteOwnedListingWithPhotos(supabase, listing.id);
      setDeleteDialogOpen(false);
      router.push("/my-listings");
      router.refresh();
    } catch (err) {
      setDeleteError(extractErrorMessage(err, "Failed to delete listing."));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/my-listings">
            <button
              type="button"
              aria-label="Back to My Listings"
              className="p-1.5 rounded-lg hover:bg-[var(--color-surface-secondary)] transition-colors"
            >
              <ArrowLeft size={18} className="text-[var(--color-text-secondary)]" />
            </button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Edit Listing</h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-0.5">
              Update room details, status, and photos
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setDeleteError(null);
            setDeleteDialogOpen(true);
          }}
          className="text-red-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200 gap-1.5 self-start sm:self-auto"
        >
          <Trash2 size={14} />
          Delete Listing
        </Button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Listing Status */}
        <div className="bg-white rounded-[14px] border border-[var(--color-border)] p-6 space-y-3">
          <h2 className="text-base font-semibold">Visibility Status</h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { value: "active", label: "Active (Public)" },
              { value: "paused", label: "Paused (Hidden)" },
            ].map((opt) => (
              <label
                key={opt.value}
                className="flex items-center justify-center gap-2 border border-[var(--color-border)] rounded-[10px] px-3 py-2.5 text-sm cursor-pointer has-[:checked]:border-[var(--color-accent)] has-[:checked]:bg-[var(--color-plum-50)] transition-colors"
              >
                <input type="radio" value={opt.value} {...register("status")} className="sr-only" />
                {opt.label}
              </label>
            ))}
          </div>
        </div>

        {/* Basic Details */}
        <div className="bg-white rounded-[14px] border border-[var(--color-border)] p-6 space-y-5">
          <h2 className="text-base font-semibold">Basic Details</h2>

          <div className="space-y-1.5">
            <Label htmlFor="title">Listing Title</Label>
            <Input
              id="title"
              placeholder="Cozy private room in Koramangala with balcony"
              {...register("title")}
            />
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
            {errors.description && (
              <p className="text-xs text-red-500">{errors.description.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="rent">Monthly Rent (₹)</Label>
              <Input id="rent" type="number" {...register("rent")} />
              {errors.rent && <p className="text-xs text-red-500">{errors.rent.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deposit">Security Deposit (₹)</Label>
              <Input id="deposit" type="number" {...register("deposit")} />
              {errors.deposit && <p className="text-xs text-red-500">{errors.deposit.message}</p>}
            </div>
          </div>
        </div>

        {/* Location */}
        <div className="bg-white rounded-[14px] border border-[var(--color-border)] p-6 space-y-5">
          <h2 className="text-base font-semibold">Location</h2>
          <p className="text-xs text-[var(--color-text-muted)] -mt-3">
            Exact address is kept private and only shared after mutual consent.
          </p>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="location">City</Label>
              <Input id="location" {...register("location")} />
              {errors.location && <p className="text-xs text-red-500">{errors.location.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="area">Area / Locality</Label>
              <Input id="area" {...register("area")} />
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
            {errors.room_type && (
              <p className="text-xs text-red-500">Please select a room type</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="total_occupants">Number of Occupants</Label>
              <Input id="total_occupants" type="number" min={1} {...register("total_occupants")} />
              {errors.total_occupants && (
                <p className="text-xs text-red-500">{errors.total_occupants.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="available_from">Available From</Label>
              <Input id="available_from" type="date" {...register("available_from")} />
              {errors.available_from && (
                <p className="text-xs text-red-500">{errors.available_from.message}</p>
              )}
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
            {LISTING_AMENITIES.map((amenity) => (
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
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold">Photos</h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Up to {MAX_LISTING_PHOTOS} images (JPEG, PNG, WebP · max 5 MB each). First photo is shown as primary.
              </p>
            </div>
            <span className="text-xs font-medium text-[var(--color-text-muted)] shrink-0">
              {photoSlots.length}/{MAX_LISTING_PHOTOS}
            </span>
          </div>

          <input
            ref={replaceInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={handleReplaceFileSelected}
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {photoSlots.map((slot, index) => {
              const src = slot.kind === "existing" ? slot.url : slot.previewUrl;
              const key = slot.kind === "existing" ? slot.id : slot.tempId;

              return (
                <div
                  key={key}
                  className="relative aspect-square rounded-[10px] overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface-secondary)] group"
                >
                  <Image
                    src={src}
                    alt={`Listing photo ${index + 1}`}
                    fill
                    unoptimized
                    className="object-cover"
                    sizes="200px"
                  />

                  {index === 0 && (
                    <span className="absolute top-1.5 left-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white">
                      Primary
                    </span>
                  )}

                  <button
                    type="button"
                    aria-label={`Remove photo ${index + 1}`}
                    onClick={() => handleRemovePhoto(index)}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 flex items-center justify-center hover:bg-red-600 transition-colors"
                  >
                    <X size={12} className="text-white" />
                  </button>

                  {/* Order & Replace controls */}
                  <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Move photo ${index + 1} left`}
                        disabled={index === 0}
                        onClick={() => movePhoto(index, -1)}
                        className="w-6 h-6 rounded-md bg-black/65 text-white flex items-center justify-center disabled:opacity-35 hover:bg-black/85 transition-colors"
                      >
                        <ArrowLeft size={11} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move photo ${index + 1} right`}
                        disabled={index === photoSlots.length - 1}
                        onClick={() => movePhoto(index, 1)}
                        className="w-6 h-6 rounded-md bg-black/65 text-white flex items-center justify-center disabled:opacity-35 hover:bg-black/85 transition-colors"
                      >
                        <ArrowRight size={11} />
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label={`Replace photo ${index + 1}`}
                      onClick={() => triggerReplacePhoto(index)}
                      className="px-2 h-6 rounded-md bg-black/65 text-white text-[10px] font-medium flex items-center gap-1 hover:bg-black/85 transition-colors"
                    >
                      <RefreshCw size={10} />
                      Replace
                    </button>
                  </div>
                </div>
              );
            })}

            {photoSlots.length < MAX_LISTING_PHOTOS && (
              <label className="aspect-square rounded-[10px] border-2 border-dashed border-[var(--color-border)] flex flex-col items-center justify-center cursor-pointer hover:border-[var(--color-plum-300)] hover:bg-[var(--color-plum-50)] transition-colors">
                <Upload size={18} className="text-[var(--color-text-muted)] mb-1" />
                <span className="text-xs text-[var(--color-text-muted)]">Add Photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="sr-only"
                  onChange={handleAddPhotos}
                />
              </label>
            )}
          </div>

          {photoError && (
            <div className="rounded-[10px] bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-600">
              {photoError}
            </div>
          )}
        </div>

        {submitError && (
          <div className="rounded-[10px] bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-600">
            {submitError}
          </div>
        )}

        {successMessage && (
          <div className="rounded-[10px] bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700 flex items-center gap-2">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <Link href={`/listings/${listing.id}`} className="sm:flex-1">
            <Button type="button" variant="outline" className="w-full" disabled={submitting}>
              Cancel
            </Button>
          </Link>
          <Button type="submit" className="sm:flex-1" size="lg" loading={submitting}>
            Save Changes
          </Button>
        </div>
      </form>

      <DeleteListingDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        listingTitle={listing.title}
        deleting={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
