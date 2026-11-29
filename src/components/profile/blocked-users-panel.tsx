"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, ShieldCheck } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { formatDate, getInitials } from "@/lib/utils";

export interface BlockedUserEntry {
  blockId: string;
  blockedUserId: string;
  fullName: string;
  avatarUrl: string | null;
  createdAt: string;
}

interface BlockedUsersPanelProps {
  userId: string;
  initialBlocked: BlockedUserEntry[];
}

export function BlockedUsersPanel({ userId, initialBlocked }: BlockedUsersPanelProps) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [blocked, setBlocked] = useState<BlockedUserEntry[]>(initialBlocked);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleUnblock(entry: BlockedUserEntry) {
    setError(null);
    setBusyId(entry.blockId);

    const { error: deleteError } = await supabase
      .from("user_blocks")
      .delete()
      .eq("id", entry.blockId)
      .eq("blocker_id", userId);

    if (deleteError) {
      setError("Could not unblock user. Please try again.");
    } else {
      setBlocked((prev) => prev.filter((item) => item.blockId !== entry.blockId));
      router.refresh();
    }

    setBusyId(null);
  }

  return (
    <section
      id="blocked-users"
      className="rounded-[16px] border border-[var(--color-border)] bg-white p-8 space-y-5"
    >
      <div className="flex items-start gap-3 pb-2 border-b border-[var(--color-border-subtle)]">
        <div className="w-9 h-9 rounded-xl bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] flex items-center justify-center shrink-0">
          <Ban size={17} />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Blocked Users
          </h2>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Blocked users are hidden from Discover and cannot message you.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-[8px] bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {blocked.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">
          You haven&apos;t blocked anyone.
        </p>
      ) : (
        <div className="divide-y divide-[var(--color-border-subtle)]">
          {blocked.map((entry) => (
            <div key={entry.blockId} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar className="w-10 h-10 shrink-0">
                  <AvatarImage src={entry.avatarUrl || undefined} />
                  <AvatarFallback>{getInitials(entry.fullName)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--color-text-primary)] truncate">
                    {entry.fullName}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Blocked {formatDate(entry.createdAt)}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busyId === entry.blockId}
                onClick={() => handleUnblock(entry)}
                className="gap-1.5 shrink-0"
              >
                <ShieldCheck size={14} />
                {busyId === entry.blockId ? "Updating..." : "Unblock"}
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
