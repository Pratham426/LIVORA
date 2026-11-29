import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/layout/navbar";
import { ProfileForm } from "@/components/profile/profile-form";
import { PreferencesForm } from "@/components/profile/preferences-form";
import { BlockedUsersPanel, type BlockedUserEntry } from "@/components/profile/blocked-users-panel";
import type { Profile, UserPreferences } from "@/lib/types";

export const metadata = {
  title: "My Profile — LIVORA",
};

export default async function ProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login?redirect=/profile");
  }

  const [{ data: profile }, { data: preferences }, { data: blocks }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, user_id, full_name, avatar_url, age, occupation, bio, intent, onboarding_completed")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("user_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("user_blocks")
      .select("id, blocked_id, created_at")
      .eq("blocker_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const blockedIds = (blocks ?? []).map((b) => b.blocked_id);
  const { data: blockedProfiles } =
    blockedIds.length > 0
      ? await supabase
          .from("profiles")
          .select("user_id, full_name, avatar_url")
          .in("user_id", blockedIds)
      : { data: [] };

  const blockedProfileMap = new Map(
    (blockedProfiles ?? []).map((p) => [p.user_id, p])
  );

  const initialBlocked: BlockedUserEntry[] = (blocks ?? []).map((b) => {
    const bp = blockedProfileMap.get(b.blocked_id);
    return {
      blockId: b.id,
      blockedUserId: b.blocked_id,
      fullName: bp?.full_name ?? "LIVORA User",
      avatarUrl: bp?.avatar_url ?? null,
      createdAt: b.created_at,
    };
  });

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-2xl mx-auto px-6 py-12 space-y-8">
          <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">
            My Profile &amp; Preferences
          </h1>

          <ProfileForm
            profile={profile as Profile | null}
            userId={user.id}
            userEmail={user.email ?? ""}
          />

          <PreferencesForm
            userId={user.id}
            initialPreferences={(preferences as UserPreferences | null) ?? null}
          />

          <BlockedUsersPanel
            userId={user.id}
            initialBlocked={initialBlocked}
          />
        </div>
      </main>
    </>
  );
}
