import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/layout/navbar";
import { NotificationsClient } from "@/components/notifications/notifications-client";
import type { AppNotification } from "@/lib/types";
import { Bell } from "lucide-react";

export const metadata = {
  title: "Notifications — LIVORA",
  description: "View your roommate match, message, and account notifications on LIVORA.",
};

export default async function NotificationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data, error } = await supabase
    .from("notifications")
    .select("id, user_id, type, title, body, data, read, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-4xl mx-auto px-6 py-12">
          <div className="mb-8">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-accent)] uppercase tracking-wider mb-1">
              <Bell size={13} />
              Activity
            </div>
            <h1 className="text-3xl font-bold text-[var(--color-text-primary)]">
              Notifications
            </h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-1">
              Stay updated on new matches, messages, and important safety notices.
            </p>
          </div>

          <NotificationsClient
            initialNotifications={(data ?? []) as AppNotification[]}
            userId={user.id}
            hasLoadError={Boolean(error)}
          />
        </div>
      </main>
    </>
  );
}
