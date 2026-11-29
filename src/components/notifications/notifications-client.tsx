"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { AppNotification } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Bell,
  Check,
  CheckCheck,
  Heart,
  Home,
  MessageCircle,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
} from "lucide-react";

interface NotificationsClientProps {
  initialNotifications: AppNotification[];
  userId: string;
  hasLoadError?: boolean;
}

function getNotificationHref(item: AppNotification): string {
  const data = item.data ?? {};
  if (typeof data.conversation_id === "string" && data.conversation_id) {
    return `/messages/${data.conversation_id}`;
  }
  if (typeof data.listing_id === "string" && data.listing_id) {
    return `/listings/${data.listing_id}`;
  }
  const type = item.type.toLowerCase();
  if (type.includes("message")) return "/messages";
  if (type.includes("match") || type.includes("like")) return "/matches";
  if (type.includes("listing")) return "/listings";
  if (type.includes("safety") || type.includes("report")) return "/safety";
  return "/dashboard";
}

function getNotificationIcon(type: string) {
  const lower = type.toLowerCase();
  if (lower.includes("match") || lower.includes("like")) return Heart;
  if (lower.includes("message")) return MessageCircle;
  if (lower.includes("listing")) return Home;
  if (lower.includes("safety") || lower.includes("report")) return ShieldCheck;
  return Bell;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
}

export function NotificationsClient({
  initialNotifications,
  userId,
  hasLoadError = false,
}: NotificationsClientProps) {
  const supabase = useMemo(() => createClient(), []);
  const [notifications, setNotifications] = useState<AppNotification[]>(initialNotifications);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const channel = supabase
      .channel(`notifications-feed:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const incoming = payload.new as AppNotification;
          setNotifications((prev) => {
            if (prev.some((n) => n.id === incoming.id)) return prev;
            return [incoming, ...prev];
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const updated = payload.new as AppNotification;
          setNotifications((prev) =>
            prev.map((n) => (n.id === updated.id ? updated : n))
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, userId]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visible = filter === "unread" ? notifications.filter((n) => !n.read) : notifications;

  async function markOneRead(id: string) {
    setActionError(null);
    setBusyId(id);
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("id", id)
      .eq("user_id", userId);

    if (error) {
      setActionError("Could not update notification status. Please try again.");
    } else {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    }
    setBusyId(null);
  }

  async function markAllRead() {
    if (unreadCount === 0) return;
    setActionError(null);
    setMarkingAll(true);
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", userId)
      .eq("read", false);

    if (error) {
      setActionError("Could not mark all notifications as read. Please try again.");
    } else {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    }
    setMarkingAll(false);
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[10px] border border-[var(--color-border)] bg-white p-1">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition-colors cursor-pointer ${
              filter === "all"
                ? "bg-[var(--color-plum-50)] text-[var(--color-accent)]"
                : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("unread")}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition-colors cursor-pointer ${
              filter === "unread"
                ? "bg-[var(--color-plum-50)] text-[var(--color-accent)]"
                : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={unreadCount === 0 || markingAll}
          onClick={markAllRead}
          className="gap-1.5"
        >
          <CheckCheck size={14} />
          {markingAll ? "Updating..." : "Mark all as read"}
        </Button>
      </div>

      {(hasLoadError || actionError) && (
        <div className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[var(--color-error)] flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span>{actionError ?? "We couldn't load some notifications right now. Please refresh."}</span>
        </div>
      )}

      {/* List */}
      {visible.length === 0 ? (
        <div className="rounded-[16px] border border-[var(--color-border)] bg-white p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-surface-secondary)] flex items-center justify-center mx-auto mb-4 text-[var(--color-text-muted)]">
            <Bell size={22} />
          </div>
          <h2 className="text-lg font-semibold mb-1">
            {filter === "unread" ? "You're all caught up" : "No notifications yet"}
          </h2>
          <p className="text-sm text-[var(--color-text-muted)] max-w-md mx-auto mb-6">
            {filter === "unread"
              ? "You have read all of your notifications."
              : "When you get a new roommate match, message, or listing update, it will appear here."}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/discover">
              <Button size="sm">Discover Roommates</Button>
            </Link>
            <Link href="/listings">
              <Button variant="outline" size="sm">Browse Listings</Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item) => {
            const Icon = getNotificationIcon(item.type);
            const href = getNotificationHref(item);
            return (
              <div
                key={item.id}
                className={`rounded-[12px] border p-4 sm:p-5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  item.read
                    ? "border-[var(--color-border)] bg-white"
                    : "border-[var(--color-plum-200)] bg-[var(--color-plum-50)]/40"
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      item.read
                        ? "bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)]"
                        : "bg-[var(--color-plum-100)] text-[var(--color-accent)]"
                    }`}
                  >
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                        {item.title}
                      </p>
                      {!item.read && (
                        <Badge variant="plum" className="text-[10px] px-1.5 py-0">
                          New
                        </Badge>
                      )}
                      <span className="text-xs text-[var(--color-text-muted)]">
                        {formatRelativeTime(item.created_at)}
                      </span>
                    </div>
                    {item.body && (
                      <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                        {item.body}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 sm:pl-4">
                  {!item.read && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => markOneRead(item.id)}
                      className="gap-1 text-xs"
                    >
                      <Check size={14} />
                      {busyId === item.id ? "Saving..." : "Mark read"}
                    </Button>
                  )}
                  <Link
                    href={href}
                    onClick={() => {
                      if (!item.read) void markOneRead(item.id);
                    }}
                  >
                    <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                      Open
                      <ArrowRight size={13} />
                    </Button>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
