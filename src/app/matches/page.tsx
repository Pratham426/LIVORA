import { redirect } from "next/navigation";
import Link from "next/link";
import { Heart, ArrowRight, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/layout/navbar";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { MatchActions } from "@/components/matches/match-actions";
import { getInitials } from "@/lib/utils";

export const metadata = { title: "Matches" };

export default async function MatchesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login?redirect=/matches");

  const { data: matches, error: matchesError } = await supabase
    .from("matches")
    .select(`
      id,
      created_at,
      user1_id,
      user2_id
    `)
    .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
    .order("created_at", { ascending: false });

  if (matchesError) {
    console.error("Matches query error:", matchesError.code, matchesError.message);
  }

  // Fetch profiles for match partners
  const partnerIds =
    !matchesError && matches
      ? matches.map((m) => (m.user1_id === user.id ? m.user2_id : m.user1_id))
      : [];

  const [
    { data: profiles, error: profilesError },
    { data: conversations, error: convError },
    { data: blocks },
  ] =
    !matchesError && matches?.length
      ? await Promise.all([
          partnerIds.length > 0
            ? supabase
                .from("profiles")
                .select("user_id, full_name, avatar_url, occupation")
                .in("user_id", partnerIds)
            : Promise.resolve({ data: [], error: null }),
          supabase
            .from("conversations")
            .select("id, match_id")
            .in(
              "match_id",
              matches.map((m) => m.id)
            ),
          supabase
            .from("user_blocks")
            .select("blocker_id, blocked_id")
            .or(`blocker_id.eq.${user.id},blocked_id.eq.${user.id}`),
        ])
      : [
          { data: [], error: null },
          { data: [], error: null },
          { data: [] },
        ];

  if (profilesError) {
    console.error("Match partner profiles query error:", profilesError.code, profilesError.message);
  }
  if (convError) {
    console.error("Match conversations query error:", convError.code, convError.message);
  }

  const hasFatalError = Boolean(matchesError);
  const profileMap = new Map(profiles?.map((p) => [p.user_id, p]) || []);
  const convMap = new Map(conversations?.map((c) => [c.match_id, c.id]) || []);
  const blockedByMeSet = new Set(
    (blocks ?? []).filter((b) => b.blocker_id === user.id).map((b) => b.blocked_id)
  );
  const blockedByPartnerSet = new Set(
    (blocks ?? []).filter((b) => b.blocked_id === user.id).map((b) => b.blocker_id)
  );

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-2xl mx-auto px-4 py-10">
          <div className="mb-8">
            <h1 className="text-2xl font-bold">My Matches</h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-1">
              {hasFatalError
                ? "Unable to retrieve matches right now"
                : `${matches?.length || 0} mutual match${matches?.length !== 1 ? "es" : ""}`}
            </p>
          </div>

          {hasFatalError ? (
            <div className="rounded-[16px] border border-red-200 bg-red-50 p-8 text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="text-red-600" size={22} />
              </div>
              <h2 className="font-semibold text-base text-red-700 mb-1">
                Unable to load matches
              </h2>
              <p className="text-sm text-red-600 mb-6">
                We couldn&apos;t load your matches right now. Please try again in a moment.
              </p>
              <Link href="/matches">
                <Button variant="outline" size="sm">
                  Retry
                </Button>
              </Link>
            </div>
          ) : !matches?.length ? (
            <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-12 text-center">
              <div className="w-14 h-14 rounded-full bg-[var(--color-plum-100)] flex items-center justify-center mx-auto mb-5">
                <Heart className="text-[var(--color-accent)]" size={24} />
              </div>
              <h2 className="font-semibold text-lg mb-2">No matches yet</h2>
              <p className="text-sm text-[var(--color-text-muted)] mb-6">
                Keep exploring profiles. When both of you like each other, a match is created.
              </p>
              <Link href="/discover">
                <Button size="sm" className="gap-2">
                  Discover Roommates <ArrowRight size={14} />
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {matches.map((match) => {
                const partnerId = match.user1_id === user.id ? match.user2_id : match.user1_id;
                const partner = profileMap.get(partnerId);
                const convId = convMap.get(match.id);

                return (
                  <div
                    key={match.id}
                    className="bg-white rounded-[14px] border border-[var(--color-border)] p-4 flex items-center gap-4 hover:border-[var(--color-plum-300)] transition-colors"
                  >
                    <Avatar className="w-12 h-12">
                      <AvatarImage src={partner?.avatar_url || undefined} />
                      <AvatarFallback>
                        {getInitials(partner?.full_name || "?")}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-[var(--color-text-primary)]">
                        {partner?.full_name || "LIVORA User"}
                      </p>
                      {partner?.occupation && (
                        <p className="text-xs text-[var(--color-text-muted)]">{partner.occupation}</p>
                      )}
                      <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                        Matched{" "}
                        {new Date(match.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </p>
                    </div>

                    <MatchActions
                      currentUserId={user.id}
                      partnerId={partnerId}
                      partnerName={partner?.full_name || "this user"}
                      convId={convId}
                      initialBlockedByMe={blockedByMeSet.has(partnerId)}
                      blockedByPartner={blockedByPartnerSet.has(partnerId)}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
