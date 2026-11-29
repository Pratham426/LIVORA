import React from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Home,
  Search,
  Users,
  MessageCircle,
  Heart,
  Bookmark,
  Plus,
  ArrowRight,
  TrendingUp,
  Bell,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  // Fetch profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .single();

  // Redirect to onboarding if not completed
  if (!profile?.onboarding_completed) {
    redirect("/onboarding");
  }

  // Fetch counts
  const [
    { count: matchCount },
    { count: messageCount },
    { count: listingCount },
    { count: savedCount },
    { count: unreadNotificationCount },
  ] = await Promise.all([
    supabase.from("matches").select("*", { count: "exact", head: true }).or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`),
    supabase.from("conversations").select("conversation_members!inner(*)", { count: "exact", head: true }).eq("conversation_members.user_id", user.id),
    supabase.from("listings").select("*", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "active"),
    supabase.from("saved_listings").select("*", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("notifications").select("*", { count: "exact", head: true }).eq("user_id", user.id).eq("read", false),
  ]);

  const firstName = profile?.full_name?.split(" ")[0] || "there";
  const intent = profile?.intent;

  const intentLabel = {
    have_room: "Listing a Room",
    need_room: "Looking for a Room",
    find_roommate: "Finding a Flatmate",
  }[intent as string] || "Getting Started";

  const quickActions = [
    intent === "have_room" && {
      icon: Plus,
      label: "Create a Listing",
      description: "Post your room for others to discover",
      href: "/listings/create",
      primary: true,
    },
    {
      icon: Search,
      label: "Browse Listings",
      description: "Find available rooms near you",
      href: "/listings",
      primary: intent === "need_room",
    },
    {
      icon: Bookmark,
      label: "Saved Rooms",
      description: `${savedCount ?? 0} saved listing${(savedCount ?? 0) === 1 ? "" : "s"}`,
      href: "/saved",
    },
    {
      icon: Users,
      label: "Discover Roommates",
      description: "Find compatible people to live with",
      href: "/discover",
      primary: intent === "find_roommate",
    },
    {
      icon: Heart,
      label: "My Matches",
      description: `${matchCount ?? 0} mutual matches`,
      href: "/matches",
    },
    {
      icon: MessageCircle,
      label: "Messages",
      description: "Chat with your matches",
      href: "/messages",
    },
    {
      icon: Bell,
      label: "Notifications",
      description:
        (unreadNotificationCount ?? 0) > 0
          ? `${unreadNotificationCount} unread notification${unreadNotificationCount === 1 ? "" : "s"}`
          : "All caught up",
      href: "/notifications",
    },
  ].filter(Boolean) as Array<{
    icon: React.ElementType;
    label: string;
    description: string;
    href: string;
    primary?: boolean;
  }>;

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-7xl mx-auto px-6 py-12">

          {/* Header */}
          <div className="mb-10">
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline">{intentLabel}</Badge>
            </div>
            <h1 className="text-3xl font-bold text-[var(--color-text-primary)]">
              Welcome back, {firstName}
            </h1>
            <p className="text-[var(--color-text-muted)] mt-1">
              Your roommate search dashboard.
            </p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
            {[
              { label: "Matches", value: matchCount ?? 0, icon: Heart, href: "/matches" },
              { label: "Messages", value: messageCount ?? 0, icon: MessageCircle, href: "/messages" },
              { label: "My Listings", value: listingCount ?? 0, icon: Home, href: "/my-listings" },
              { label: "Discover", value: "Explore", icon: TrendingUp, href: "/discover" },
            ].map((stat) => (
              <Link
                key={stat.label}
                href={stat.href}
                className="rounded-[12px] border border-[var(--color-border)] bg-white p-5 hover:border-[var(--color-plum-300)] transition-colors group"
              >
                <div className="flex items-center justify-between mb-3">
                  <stat.icon size={18} className="text-[var(--color-text-muted)] group-hover:text-[var(--color-accent)] transition-colors" />
                  <ArrowRight size={14} className="text-[var(--color-text-muted)] opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <p className="text-2xl font-bold text-[var(--color-text-primary)]">{stat.value}</p>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{stat.label}</p>
              </Link>
            ))}
          </div>

          {/* Quick Actions */}
          <div>
            <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {quickActions.map((action) => (
                <Link
                  key={action.label}
                  href={action.href}
                  className={`rounded-[12px] border p-5 flex items-start gap-4 group transition-all ${
                    action.primary
                      ? "border-[var(--color-plum-200)] bg-[var(--color-plum-50)] hover:border-[var(--color-accent)]"
                      : "border-[var(--color-border)] bg-white hover:border-[var(--color-plum-300)]"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      action.primary
                        ? "bg-[var(--color-plum-100)] text-[var(--color-accent)]"
                        : "bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)]"
                    }`}
                  >
                    <action.icon size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[var(--color-text-primary)]">{action.label}</p>
                    <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{action.description}</p>
                  </div>
                  <ArrowRight size={15} className="text-[var(--color-text-muted)] mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </Link>
              ))}
            </div>
          </div>

          {/* Profile completion prompt if any fields missing */}
          {(!profile?.bio || !profile?.occupation) && (
            <div className="mt-8 rounded-[12px] border border-[var(--color-plum-200)] bg-[var(--color-plum-50)] p-5 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-[var(--color-text-primary)]">Complete your profile</p>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  A complete profile gets more matches.
                </p>
              </div>
              <Link href="/profile">
                <Button size="sm" className="gap-1.5">
                  Update <ArrowRight size={13} />
                </Button>
              </Link>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
