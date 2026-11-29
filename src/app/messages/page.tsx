import { redirect } from "next/navigation";
import Link from "next/link";
import { MessageCircle, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { getInitials } from "@/lib/utils";

export const metadata = { title: "Messages" };

export default async function MessagesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login?redirect=/messages");

  const { data: memberships, error: membershipsError } = await supabase
    .from("conversation_members")
    .select(`
      conversation_id,
      last_read_at,
      conversations(
        id,
        created_at,
        messages(content, created_at, sender_id)
      )
    `)
    .eq("user_id", user.id)
    .order("created_at", { referencedTable: "conversations", ascending: false });

  if (membershipsError) {
    console.error("Messages list query error:", membershipsError.code, membershipsError.message);
  }

  // Get partner user IDs per conversation
  const convIds = !membershipsError && memberships ? memberships.map((m) => m.conversation_id) : [];

  const { data: allMembers, error: membersError } =
    convIds.length > 0
      ? await supabase
          .from("conversation_members")
          .select("conversation_id, user_id")
          .in("conversation_id", convIds)
          .neq("user_id", user.id)
      : { data: [], error: null };

  if (membersError) {
    console.error("Conversation members lookup error:", membersError.code, membersError.message);
  }

  const partnerIds = [...new Set(allMembers?.map((m) => m.user_id) || [])];

  const [{ data: profiles, error: profilesError }, { data: blocks }] =
    partnerIds.length > 0
      ? await Promise.all([
          supabase
            .from("profiles")
            .select("user_id, full_name, avatar_url")
            .in("user_id", partnerIds),
          supabase
            .from("user_blocks")
            .select("blocker_id, blocked_id")
            .or(`blocker_id.eq.${user.id},blocked_id.eq.${user.id}`),
        ])
      : [{ data: [], error: null }, { data: [] }];

  if (profilesError) {
    console.error("Conversation partner profiles error:", profilesError.code, profilesError.message);
  }

  const hasFatalError = Boolean(membershipsError);
  const profileMap = new Map(profiles?.map((p) => [p.user_id, p]) || []);
  const partnerMap = new Map(allMembers?.map((m) => [m.conversation_id, m.user_id]) || []);
  const blockedPartnerIds = new Set(
    (blocks ?? []).map((b) => (b.blocker_id === user.id ? b.blocked_id : b.blocker_id))
  );

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-2xl mx-auto px-4 py-10">
          <div className="mb-8">
            <h1 className="text-2xl font-bold">Messages</h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-1">
              Conversations with your matches
            </p>
          </div>

          {hasFatalError ? (
            <div className="rounded-[16px] border border-red-200 bg-red-50 p-8 text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="text-red-600" size={22} />
              </div>
              <h2 className="font-semibold text-base text-red-700 mb-1">
                Unable to load conversations
              </h2>
              <p className="text-sm text-red-600 mb-6">
                We couldn&apos;t load your messages right now. Please try again in a moment.
              </p>
              <Link href="/messages">
                <Button variant="outline" size="sm">
                  Retry
                </Button>
              </Link>
            </div>
          ) : !memberships?.length ? (
            <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-12 text-center">
              <div className="w-14 h-14 rounded-full bg-[var(--color-plum-100)] flex items-center justify-center mx-auto mb-5">
                <MessageCircle className="text-[var(--color-accent)]" size={24} />
              </div>
              <h2 className="font-semibold text-lg mb-2">No conversations yet</h2>
              <p className="text-sm text-[var(--color-text-muted)]">
                Match with someone to start chatting.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-[16px] border border-[var(--color-border)] divide-y divide-[var(--color-border-subtle)]">
              {memberships.map((m) => {
                const conv = m.conversations as unknown as {
                  id: string;
                  created_at: string;
                  messages: { content: string; created_at: string; sender_id: string }[];
                };
                if (!conv) return null;
                const partnerId = partnerMap.get(m.conversation_id);
                const partner = partnerId ? profileMap.get(partnerId) : null;
                const isBlocked = partnerId ? blockedPartnerIds.has(partnerId) : false;
                const lastMsg = [...(conv.messages || [])].sort(
                  (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
                )[0];
                const isUnread = Boolean(
                  lastMsg &&
                    lastMsg.sender_id !== user.id &&
                    (!m.last_read_at ||
                      new Date(lastMsg.created_at).getTime() > new Date(m.last_read_at).getTime())
                );

                return (
                  <Link
                    key={m.conversation_id}
                    href={`/messages/${conv.id}`}
                    className={`flex items-center gap-4 p-4 hover:bg-[var(--color-surface-secondary)] transition-colors first:rounded-t-[16px] last:rounded-b-[16px] ${
                      isUnread ? "bg-[var(--color-plum-50)]/40" : ""
                    }`}
                  >
                    <div className="relative shrink-0">
                      <Avatar className="w-12 h-12">
                        <AvatarImage src={partner?.avatar_url || undefined} />
                        <AvatarFallback>{getInitials(partner?.full_name || "?")}</AvatarFallback>
                      </Avatar>
                      {isUnread && (
                        <span
                          aria-label="Unread messages"
                          className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[var(--color-accent)] ring-2 ring-white"
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className={`text-sm ${isUnread ? "font-bold text-[var(--color-text-primary)]" : "font-semibold"}`}>
                          {partner?.full_name || "LIVORA User"}
                        </p>
                        {isUnread && (
                          <Badge variant="plum" className="text-[10px] px-1.5 py-0">
                            New
                          </Badge>
                        )}
                        {isBlocked && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-[var(--color-error)] border-red-200">
                            Blocked
                          </Badge>
                        )}
                      </div>
                      {lastMsg && (
                        <p
                          className={`text-xs line-clamp-1 mt-0.5 ${
                            isUnread
                              ? "font-medium text-[var(--color-text-primary)]"
                              : "text-[var(--color-text-muted)]"
                          }`}
                        >
                          {lastMsg.sender_id === user.id ? "You: " : ""}
                          {lastMsg.content}
                        </p>
                      )}
                    </div>
                    {lastMsg && (
                      <span className="text-xs text-[var(--color-text-muted)] shrink-0">
                        {new Date(lastMsg.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
