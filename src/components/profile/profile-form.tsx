"use client";

import { useState, useRef, useCallback } from "react";
import Image from "next/image";
import { Camera, Loader2, Trash2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import type { Profile, UserIntent } from "@/lib/types";

const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB — matches avatars bucket limit

function getSafeExtension(fileName: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase();
  const allowed: Record<string, string> = { jpg: "jpg", jpeg: "jpg", png: "png", webp: "webp" };
  return allowed[ext ?? ""] ?? "jpg";
}

function extractAvatarStoragePath(urlStr: string): string | null {
  try {
    const parsed = new URL(urlStr);
    const parts = parsed.pathname.split("/avatars/");
    if (!parts[1]) return null;
    return decodeURIComponent(parts[1].split("?")[0]);
  } catch {
    return null;
  }
}

interface Props {
  profile: Profile | null;
  userId: string;
  userEmail: string;
}

export function ProfileForm({ profile, userId, userEmail }: Props) {
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form state — initialised from server-fetched profile
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [age, setAge] = useState(profile?.age ? String(profile.age) : "");
  const [intent, setIntent] = useState<UserIntent | "">(profile?.intent ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [occupation, setOccupation] = useState(profile?.occupation ?? "");

  // Avatar state
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile?.avatar_url ?? null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null); // object URL for preview
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  // UI state
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ── Validation ──────────────────────────────────────────────────────────────
  function validateProfileFields(): string | null {
    if (!fullName.trim() || fullName.trim().length < 2) return "Full name must be at least 2 characters.";
    if (fullName.trim().length > 100) return "Full name must be at most 100 characters.";
    if (age.trim()) {
      const numericAge = Number(age);
      if (Number.isNaN(numericAge) || !Number.isInteger(numericAge) || numericAge < 18 || numericAge > 100) {
        return "Age must be a whole number between 18 and 100.";
      }
    }
    if (bio.length > 500) return "Bio must be at most 500 characters.";
    if (occupation.length > 100) return "Occupation must be at most 100 characters.";
    return null;
  }

  // ── Avatar file selection (preview only, not uploaded yet) ──────────────────
  const handleAvatarFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.includes(file.type as (typeof ALLOWED_AVATAR_TYPES)[number])) {
      setError("Avatar must be a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError("Avatar image must be smaller than 2 MB.");
      return;
    }

    // Show preview immediately — will upload on save
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setPendingFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    setError(null);
  }, [avatarPreview]);

  // ── Upload avatar to storage ────────────────────────────────────────────────
  async function uploadAvatar(file: File): Promise<{ publicUrl: string; storagePath: string } | null> {
    setUploadingAvatar(true);
    try {
      const ext = getSafeExtension(file.name);
      // Use a unique filename inside userId's folder so replacing never overwrites
      // the currently saved avatar before the database update succeeds.
      const storagePath = `${userId}/avatar-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(storagePath, file, {
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) {
        setError(`Avatar upload failed: ${uploadError.message}`);
        return null;
      }

      const { data: { publicUrl } } = supabase.storage
        .from("avatars")
        .getPublicUrl(storagePath);

      return { publicUrl, storagePath };
    } finally {
      setUploadingAvatar(false);
    }
  }

  // ── Remove avatar ───────────────────────────────────────────────────────────
  async function handleRemoveAvatar() {
    setError(null);
    setSuccess(null);

    // If the user only chose an unsaved local preview and has no stored avatar,
    // clear the preview locally without touching DB or Storage.
    if (!avatarUrl) {
      if (avatarPreview) {
        URL.revokeObjectURL(avatarPreview);
        setAvatarPreview(null);
        setPendingFile(null);
      }
      return;
    }

    setRemovingAvatar(true);
    try {
      const previousStoragePath = extractAvatarStoragePath(avatarUrl);

      // Update DB first so a failed DB write never leaves the profile pointing
      // to a deleted/missing storage object.
      const { data: updatedRow, error: dbError } = await supabase
        .from("profiles")
        .update({ avatar_url: null, updated_at: new Date().toISOString() })
        .eq("user_id", userId)
        .select("user_id")
        .maybeSingle();

      if (dbError || !updatedRow) {
        setError(`Failed to remove avatar: ${dbError?.message ?? "Profile record not found."}`);
        return;
      }

      // Clear local state once DB update succeeded
      if (avatarPreview) {
        URL.revokeObjectURL(avatarPreview);
        setAvatarPreview(null);
        setPendingFile(null);
      }
      setAvatarUrl(null);

      // Best-effort cleanup of the old storage object after DB commit
      if (previousStoragePath) {
        await supabase.storage.from("avatars").remove([previousStoragePath]);
      }

      setSuccess("Avatar removed.");
    } finally {
      setRemovingAvatar(false);
    }
  }

  // ── Save profile ────────────────────────────────────────────────────────────
  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const validationError = validateProfileFields();
    if (validationError) { setError(validationError); return; }

    setSaving(true);
    try {
      const previousAvatarUrl = avatarUrl;
      let newAvatarUrl = avatarUrl;
      let uploadedStoragePath: string | null = null;

      // If user chose a new avatar file, upload it to a fresh path first
      if (pendingFile) {
        const uploaded = await uploadAvatar(pendingFile);
        if (!uploaded) {
          // uploadAvatar already set the error; existing DB + storage avatar remain intact
          return;
        }
        newAvatarUrl = uploaded.publicUrl;
        uploadedStoragePath = uploaded.storagePath;
      }

      const { data: updatedRow, error: dbError } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          age: age.trim() ? Number(age) : null,
          intent: intent || null,
          bio: bio.trim() || null,
          occupation: occupation.trim() || null,
          avatar_url: newAvatarUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", userId)
        .select("user_id")
        .maybeSingle();

      if (dbError || !updatedRow) {
        // Roll back newly uploaded orphan so the previous avatar remains intact
        if (uploadedStoragePath) {
          await supabase.storage.from("avatars").remove([uploadedStoragePath]);
        }
        setError(`Failed to save profile: ${dbError?.message ?? "Profile record not found."}`);
        return;
      }

      // Commit avatar to state; drop the preview object URL and clean up old object
      if (pendingFile && newAvatarUrl) {
        setAvatarUrl(newAvatarUrl);
        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
        setAvatarPreview(null);
        setPendingFile(null);

        if (previousAvatarUrl) {
          const oldPath = extractAvatarStoragePath(previousAvatarUrl);
          if (oldPath && oldPath !== uploadedStoragePath) {
            await supabase.storage.from("avatars").remove([oldPath]);
          }
        }
      }

      setSuccess("Profile saved successfully.");
    } finally {
      setSaving(false);
    }
  }

  const displayedAvatar = avatarPreview ?? avatarUrl;
  const isBusy = saving || uploadingAvatar || removingAvatar;

  return (
    <form
      onSubmit={handleSave}
      className="rounded-[16px] border border-[var(--color-border)] bg-white p-8 space-y-7"
    >
      {/* ── Avatar Section ─────────────────────────────────────────── */}
      <div className="flex items-center gap-6">
        {/* Avatar display */}
        <div className="relative shrink-0">
          <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[var(--color-border)] bg-[var(--color-surface-secondary)] flex items-center justify-center">
            {displayedAvatar ? (
              <Image
                src={displayedAvatar}
                alt="Profile avatar"
                width={80}
                height={80}
                className="object-cover w-full h-full"
                unoptimized // avoid Next.js caching stale avatar
              />
            ) : (
              <User size={32} className="text-[var(--color-text-muted)]" />
            )}
          </div>
          {/* Camera badge */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            aria-label="Change avatar"
            className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[var(--color-accent)] text-white flex items-center justify-center hover:bg-[var(--color-accent-hover)] transition-colors disabled:opacity-50"
          >
            <Camera size={13} />
          </button>
        </div>

        {/* Avatar actions */}
        <div>
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">Profile Photo</p>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5 mb-3">
            JPEG, PNG, or WebP · max 2 MB
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadingAvatar ? (
                <><Loader2 size={13} className="animate-spin mr-1.5" /> Uploading…</>
              ) : (
                <><Camera size={13} className="mr-1.5" /> {displayedAvatar ? "Change" : "Upload"}</>
              )}
            </Button>
            {displayedAvatar && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={handleRemoveAvatar}
                className="text-red-600 hover:text-red-700 border-red-200 hover:border-red-300"
              >
                {removingAvatar ? (
                  <><Loader2 size={13} className="animate-spin mr-1.5" /> Removing…</>
                ) : (
                  <><Trash2 size={13} className="mr-1.5" /> Remove</>
                )}
              </Button>
            )}
          </div>
          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleAvatarFileChange}
          />
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-[var(--color-border)]" />

      {/* ── Email (read-only) ─────────────────────────────────────── */}
      <div className="space-y-1.5">
        <Label className="text-sm font-medium text-[var(--color-text-secondary)]">
          Email address
        </Label>
        <Input
          value={userEmail}
          disabled
          className="bg-[var(--color-surface-secondary)] text-[var(--color-text-muted)] cursor-not-allowed"
        />
        <p className="text-xs text-[var(--color-text-muted)]">
          Email is managed through your account settings and cannot be changed here.
        </p>
      </div>

      {/* ── Full Name ─────────────────────────────────────────────── */}
      <div className="space-y-1.5">
        <Label htmlFor="full_name" className="text-sm font-medium text-[var(--color-text-primary)]">
          Full name <span className="text-red-500">*</span>
        </Label>
        <Input
          id="full_name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Your full name"
          maxLength={100}
          required
          disabled={isBusy}
        />
      </div>

      {/* ── Occupation ───────────────────────────────────────────── */}
      <div className="space-y-1.5">
        <Label htmlFor="occupation" className="text-sm font-medium text-[var(--color-text-primary)]">
          Occupation
        </Label>
        <Input
          id="occupation"
          value={occupation}
          onChange={(e) => setOccupation(e.target.value)}
          placeholder="e.g. Software Engineer, Student, Designer"
          maxLength={100}
          disabled={isBusy}
        />
      </div>

      {/* ── Age & Looking For ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="age" className="text-sm font-medium text-[var(--color-text-primary)]">
            Age
          </Label>
          <Input
            id="age"
            type="number"
            min={18}
            max={100}
            value={age}
            onChange={(e) => setAge(e.target.value)}
            placeholder="e.g. 24"
            disabled={isBusy}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="intent" className="text-sm font-medium text-[var(--color-text-primary)]">
            Current goal
          </Label>
          <select
            id="intent"
            value={intent}
            onChange={(e) => setIntent(e.target.value as UserIntent | "")}
            disabled={isBusy}
            className="w-full h-10 rounded-[8px] border border-[var(--color-border)] bg-white px-3 text-sm text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]"
          >
            <option value="">Select goal</option>
            <option value="have_room">I have a room / flat</option>
            <option value="need_room">I need a room</option>
            <option value="find_roommate">Find a flatmate first</option>
          </select>
        </div>
      </div>

      {/* ── Bio ──────────────────────────────────────────────────── */}
      <div className="space-y-1.5">
        <Label htmlFor="bio" className="text-sm font-medium text-[var(--color-text-primary)]">
          Bio
        </Label>
        <Textarea
          id="bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Tell potential roommates a little about yourself…"
          maxLength={500}
          rows={4}
          disabled={isBusy}
          className="resize-none"
        />
        <p className="text-xs text-[var(--color-text-muted)] text-right">
          {bio.length} / 500
        </p>
      </div>

      {/* ── Feedback messages ─────────────────────────────────────── */}
      {error && (
        <div className="rounded-[8px] bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-[8px] bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {/* ── Save button ───────────────────────────────────────────── */}
      <div className="flex items-center justify-between pt-1">
        <p className="text-xs text-[var(--color-text-muted)]">
          {pendingFile ? "⚠ Unsaved photo — click Save to upload it." : ""}
        </p>
        <Button
          type="submit"
          disabled={isBusy}
          className="gap-2"
        >
          {saving ? (
            <><Loader2 size={15} className="animate-spin" /> Saving…</>
          ) : "Save Profile"}
        </Button>
      </div>
    </form>
  );
}
