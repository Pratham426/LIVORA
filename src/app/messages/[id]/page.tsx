"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Send, ArrowLeft, AlertCircle, RefreshCw, Ban, Flag, ShieldCheck, CheckCheck } from "lucide-react";
import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { createClient } from "@/lib/supabase/client";
import { extractErrorMessage } from "@/lib/listings-config";
import { getInitials } from "@/lib/utils";
import type { Message, Profile } from "@/lib/types";

interface Props {
  params: Promise<{ id: string }>;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ConversationFetchResult =
  | { kind: "redirect"; redirectTo: string }
  | { kind: "unauthorized"; userId: string }
  | {
      kind: "ready";
      userId: string;
      messages: Message[];
      partner: Profile | null;
      partnerLastReadAt: string | null;
      blockedByMe: boolean;
      blockedByPartner: boolean;
    };

export default function ConversationPage({ params }: Props) {
  const [convId, setConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [partner, setPartner] = useState<Profile | null>(null);
  const [partnerLastReadAt, setPartnerLastReadAt] = useState<string | null>(null);
  const [blockedByMe, setBlockedByMe] = useState(false);
  const [blockedByPartner, setBlockedByPartner] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  useEffect(() => {
    params.then((p) => setConvId(p.id));
  }, [params]);

  const isInvalidConvId = convId !== null && !UUID_REGEX.test(convId);

  const fetchConversationData = useCallback(
    async (targetConvId: string): Promise<ConversationFetchResult> => {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) {
        return {
          kind: "redirect",
          redirectTo: `/auth/login?redirect=${encodeURIComponent(`/messages/${targetConvId}`)}`,
        };
      }

      // Verify conversation membership without swallowing permission/network errors
      const { data: membership, error: membershipError } = await supabase
        .from("conversation_members")
        .select("user_id")
        .eq("conversation_id", targetConvId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (membershipError) throw membershipError;

      if (!membership) {
        return {
          kind: "unauthorized",
          userId: user.id,
        };
      }

      // Query explicit message columns only — messages.sender_id references auth.users,
      // not public.profiles, so embedding profiles(*) triggers PGRST200.
      const [{ data: msgs, error: msgsError }, { data: members, error: membersError }] =
        await Promise.all([
          supabase
            .from("messages")
            .select("id, conversation_id, sender_id, content, created_at")
            .eq("conversation_id", targetConvId)
            .order("created_at", { ascending: true })
            .limit(100),
          supabase
            .from("conversation_members")
            .select("user_id, last_read_at")
            .eq("conversation_id", targetConvId)
            .neq("user_id", user.id),
        ]);

      if (msgsError) throw msgsError;

      let partnerProfile: Profile | null = null;
      let partnerReadAt: string | null = null;
      let isBlockedByMe = false;
      let isBlockedByPartner = false;

      if (!membersError && members?.[0]) {
        const partnerId = members[0].user_id;
        partnerReadAt = (members[0] as { last_read_at?: string | null }).last_read_at ?? null;

        const [{ data: profileData }, { data: blocks }] = await Promise.all([
          supabase
            .from("profiles")
            .select("id, user_id, full_name, avatar_url, occupation")
            .eq("user_id", partnerId)
            .maybeSingle(),
          supabase
            .from("user_blocks")
            .select("blocker_id, blocked_id")
            .or(
              `and(blocker_id.eq.${user.id},blocked_id.eq.${partnerId}),and(blocker_id.eq.${partnerId},blocked_id.eq.${user.id})`
            ),
        ]);

        partnerProfile = (profileData as Profile | null) ?? null;
        isBlockedByMe = Boolean(blocks?.some((b) => b.blocker_id === user.id));
        isBlockedByPartner = Boolean(blocks?.some((b) => b.blocker_id === partnerId));
      }

      // Mark as read (non-fatal if update fails)
      await supabase
        .from("conversation_members")
        .update({ last_read_at: new Date().toISOString() })
        .eq("conversation_id", targetConvId)
        .eq("user_id", user.id);

      return {
        kind: "ready",
        userId: user.id,
        messages: (msgs || []) as Message[],
        partner: partnerProfile,
        partnerLastReadAt: partnerReadAt,
        blockedByMe: isBlockedByMe,
        blockedByPartner: isBlockedByPartner,
      };
    },
    [supabase]
  );

  useEffect(() => {
    if (!convId || !UUID_REGEX.test(convId)) return;
    let cancelled = false;

    fetchConversationData(convId)
      .then((result) => {
        if (cancelled) return;
        if (result.kind === "redirect") {
          router.push(result.redirectTo);
          return;
        }
        setCurrentUserId(result.userId);
        if (result.kind === "unauthorized") {
          setUnauthorized(true);
          return;
        }
        setUnauthorized(false);
        setMessages(result.messages);
        setPartner(result.partner);
        setPartnerLastReadAt(result.partnerLastReadAt);
        setBlockedByMe(result.blockedByMe);
        setBlockedByPartner(result.blockedByPartner);
        setLoadError(null);
        setTimeout(() => bottomRef.current?.scrollIntoView(), 100);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          extractErrorMessage(
            err,
            "Unable to load this conversation right now. Please try again."
          )
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [convId, reloadKey, fetchConversationData, router]);

  function handleRetry() {
    if (!convId || !UUID_REGEX.test(convId)) return;
    setLoading(true);
    setLoadError(null);
    setUnauthorized(false);
    setReloadKey((k) => k + 1);
  }

  useEffect(() => {
    if (!convId || !UUID_REGEX.test(convId) || unauthorized || loadError) return;

    const channel = supabase
      .channel(`conversation:${convId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${convId}`,
        },
        (payload) => {
          const incoming = payload.new as Partial<Message>;
          const incomingId = incoming?.id;
          const incomingContent = incoming?.content;
          if (typeof incomingId !== "string" || typeof incomingContent !== "string") return;

          const newMessage: Message = {
            id: incomingId,
            conversation_id: incoming.conversation_id || convId,
            sender_id: incoming.sender_id || "",
            content: incomingContent,
            created_at: incoming.created_at || new Date().toISOString(),
          };

          setMessages((prev) => {
            if (prev.some((m) => m.id === newMessage.id)) return prev;
            return [...prev, newMessage];
          });

          if (currentUserId && newMessage.sender_id !== currentUserId) {
            void supabase
              .from("conversation_members")
              .update({ last_read_at: new Date().toISOString() })
              .eq("conversation_id", convId)
              .eq("user_id", currentUserId);
          }

          setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "conversation_members",
          filter: `conversation_id=eq.${convId}`,
        },
        (payload) => {
          const updated = payload.new as { user_id?: string; last_read_at?: string | null };
          if (
            updated.user_id &&
            updated.user_id !== currentUserId &&
            updated.last_read_at
          ) {
            setPartnerLastReadAt(updated.last_read_at);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [convId, currentUserId, loadError, supabase, unauthorized]);

  const isBlocked = blockedByMe || blockedByPartner;

  async function toggleBlock() {
    if (!currentUserId || !partner?.user_id || blockBusy) return;
    setBlockBusy(true);
    setSendError(null);

    if (blockedByMe) {
      const { error } = await supabase
        .from("user_blocks")
        .delete()
        .eq("blocker_id", currentUserId)
        .eq("blocked_id", partner.user_id);
      if (error) {
        setSendError(extractErrorMessage(error, "Could not unblock this user."));
      } else {
        setBlockedByMe(false);
      }
    } else {
      const { error } = await supabase.from("user_blocks").insert({
        blocker_id: currentUserId,
        blocked_id: partner.user_id,
      });
      if (error && error.code !== "23505") {
        setSendError(extractErrorMessage(error, "Could not block this user."));
      } else {
        setBlockedByMe(true);
      }
    }

    setBlockBusy(false);
  }

  async function sendMessage() {
    if (!text.trim() || !convId || !currentUserId || sending || isBlocked) return;
    setSending(true);
    setSendError(null);
    const content = text.trim();
    setText("");

    const { data: inserted, error } = await supabase
      .from("messages")
      .insert({
        conversation_id: convId,
        sender_id: currentUserId,
        content,
      })
      .select("id, conversation_id, sender_id, content, created_at")
      .single();

    if (error) {
      setText(content);
      setSendError(extractErrorMessage(error, "Failed to send message. Please try again."));
    } else if (inserted) {
      setMessages((prev) =>
        prev.some((m) => m.id === inserted.id) ? prev : [...prev, inserted as Message]
      );
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }

    setSending(false);
  }

  if (isInvalidConvId || unauthorized) {
    return (
      <>
        <Navbar />
        <main className="min-h-screen bg-[var(--color-background)] pt-16 flex items-center justify-center px-4">
          <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-8 text-center max-w-md w-full">
            <p className="font-semibold text-base mb-2">Access denied</p>
            <p className="text-sm text-[var(--color-text-muted)] mb-5">
              You do not have access to this conversation.
            </p>
            <Link href="/messages">
              <Button variant="outline" size="sm">
                Back to Messages
              </Button>
            </Link>
          </div>
        </main>
      </>
    );
  }

  if (loadError) {
    return (
      <>
        <Navbar />
        <main className="min-h-screen bg-[var(--color-background)] pt-16 flex items-center justify-center px-4">
          <div className="rounded-[16px] border border-red-200 bg-red-50 p-8 text-center max-w-md w-full">
            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <AlertCircle size={22} className="text-red-600" />
            </div>
            <h1 className="text-base font-semibold text-red-700 mb-1">
              Unable to load conversation
            </h1>
            <p className="text-sm text-red-600 mb-6">{loadError}</p>
            <div className="flex items-center justify-center gap-3">
              <Link href="/messages">
                <Button variant="outline" size="sm">
                  Back to Messages
                </Button>
              </Link>
              <Button size="sm" onClick={handleRetry} className="gap-1.5">
                <RefreshCw size={14} />
                Try Again
              </Button>
            </div>
          </div>
        </main>
      </>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-[var(--color-background)]">
      {/* Header */}
      <header className="bg-white border-b border-[var(--color-border)] px-4 py-3 flex items-center gap-3">
        <Link href="/messages" aria-label="Back to Messages">
          <button
            type="button"
            className="p-1.5 rounded-lg hover:bg-[var(--color-surface-secondary)] transition-colors"
          >
            <ArrowLeft size={18} className="text-[var(--color-text-secondary)]" />
          </button>
        </Link>
        {partner ? (
          <>
            <Avatar className="w-9 h-9">
              <AvatarImage src={partner.avatar_url || undefined} />
              <AvatarFallback className="text-sm">{getInitials(partner.full_name)}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{partner.full_name}</p>
              {partner.occupation && (
                <p className="text-xs text-[var(--color-text-muted)] truncate">{partner.occupation}</p>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={blockBusy}
                onClick={toggleBlock}
                className="gap-1.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-error)]"
              >
                {blockedByMe ? <ShieldCheck size={14} /> : <Ban size={14} />}
                <span className="hidden sm:inline">
                  {blockBusy ? "Saving..." : blockedByMe ? "Unblock" : "Block"}
                </span>
              </Button>
              <Link href={`/report?type=user&id=${partner.user_id}`}>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-error)]"
                >
                  <Flag size={14} />
                  <span className="hidden sm:inline">Report</span>
                </Button>
              </Link>
            </div>
          </>
        ) : (
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">Conversation</p>
        )}
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-3">
        {loading && !isInvalidConvId ? (
          <div className="text-center py-12">
            <div className="w-8 h-8 rounded-full bg-[var(--color-plum-100)] animate-pulse mx-auto" />
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-sm text-[var(--color-text-muted)]">
              You matched! Start the conversation.
            </p>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isMe = msg.sender_id === currentUserId;
            const isLastSentByMe =
              isMe &&
              !messages.slice(index + 1).some((later) => later.sender_id === currentUserId);
            const isSeenByPartner =
              isLastSentByMe &&
              Boolean(partnerLastReadAt) &&
              new Date(partnerLastReadAt as string).getTime() >=
                new Date(msg.created_at).getTime();

            return (
              <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                <div
                  className={`max-w-xs sm:max-w-md px-4 py-2.5 rounded-[14px] text-sm leading-relaxed ${
                    isMe
                      ? "bg-[var(--color-accent)] text-white rounded-br-sm"
                      : "bg-white border border-[var(--color-border)] text-[var(--color-text-primary)] rounded-bl-sm"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                  <p
                    className={`text-[10px] mt-1 ${
                      isMe ? "text-white/60" : "text-[var(--color-text-muted)]"
                    }`}
                  >
                    {new Date(msg.created_at).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                {isSeenByPartner && (
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-[var(--color-text-muted)] px-1">
                    <CheckCheck size={11} className="text-[var(--color-accent)]" />
                    Seen
                  </span>
                )}
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="bg-white border-t border-[var(--color-border)] px-4 py-3">
        {isBlocked ? (
          <div className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface-secondary)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[var(--color-text-secondary)]">
              {blockedByMe
                ? "You blocked this user. Unblock them to resume messaging."
                : "You cannot send messages in this conversation."}
            </p>
            {blockedByMe && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={blockBusy}
                onClick={toggleBlock}
              >
                {blockBusy ? "Updating..." : "Unblock User"}
              </Button>
            )}
          </div>
        ) : (
          <>
            {sendError && (
              <div
                role="alert"
                className="mb-2 rounded-[8px] bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-600 flex items-center justify-between gap-2"
              >
                <span>{sendError}</span>
                <button
                  type="button"
                  onClick={() => setSendError(null)}
                  className="text-red-500 hover:text-red-700 font-medium shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="flex items-center gap-2"
            >
              <Input
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (sendError) setSendError(null);
                }}
                placeholder="Type a message…"
                maxLength={2000}
                className="flex-1"
                autoComplete="off"
              />
              <Button
                type="submit"
                size="icon"
                disabled={!text.trim() || sending || loading}
                aria-label="Send message"
                className="shrink-0"
              >
                <Send size={16} />
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
