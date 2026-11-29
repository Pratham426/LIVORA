"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Flag, MessageCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";

interface MatchActionsProps {
  currentUserId: string;
  partnerId: string;
  partnerName: string;
  convId?: string;
  initialBlockedByMe: boolean;
  blockedByPartner: boolean;
}

export function MatchActions({
  currentUserId,
  partnerId,
  partnerName,
  convId,
  initialBlockedByMe,
  blockedByPartner,
}: MatchActionsProps) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [blockedByMe, setBlockedByMe] = useState(initialBlockedByMe);
  const [busy, setBusy] = useState(false);

  const isBlocked = blockedByMe || blockedByPartner;

  async function toggleBlock() {
    setBusy(true);
    if (blockedByMe) {
      const { error } = await supabase
        .from("user_blocks")
        .delete()
        .eq("blocker_id", currentUserId)
        .eq("blocked_id", partnerId);
      if (!error) {
        setBlockedByMe(false);
        router.refresh();
      }
    } else {
      const { error } = await supabase.from("user_blocks").insert({
        blocker_id: currentUserId,
        blocked_id: partnerId,
      });
      if (!error || error.code === "23505") {
        setBlockedByMe(true);
        router.refresh();
      }
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 shrink-0">
      {isBlocked ? (
        <>
          <Badge variant="outline" className="text-xs text-[var(--color-error)] border-red-200 bg-red-50">
            {blockedByMe ? "Blocked" : "Unavailable"}
          </Badge>
          {blockedByMe && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={toggleBlock}
              className="gap-1.5 text-xs"
            >
              <ShieldCheck size={13} />
              {busy ? "Updating..." : "Unblock"}
            </Button>
          )}
        </>
      ) : (
        <>
          {convId && (
            <Link href={`/messages/${convId}`}>
              <Button size="sm" className="gap-1.5">
                <MessageCircle size={14} />
                Chat
              </Button>
            </Link>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={toggleBlock}
            title={`Block ${partnerName}`}
            aria-label={`Block ${partnerName}`}
            className="gap-1 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-error)]"
          >
            <Ban size={13} />
            <span className="hidden sm:inline">{busy ? "..." : "Block"}</span>
          </Button>
        </>
      )}

      <Link
        href={`/report?type=user&id=${partnerId}`}
        title={`Report ${partnerName}`}
        aria-label={`Report ${partnerName}`}
        className="p-2 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-error)] hover:bg-[var(--color-surface-secondary)] transition-colors"
      >
        <Flag size={14} />
      </Link>
    </div>
  );
}
