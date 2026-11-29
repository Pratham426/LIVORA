"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  X,
  MapPin,
  Briefcase,
  Utensils,
  Moon,
  Users,
  Info,
  AlertCircle,
  RefreshCw,
  SlidersHorizontal,
  Ban,
  Flag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { createClient } from "@/lib/supabase/client";
import { extractErrorMessage } from "@/lib/listings-config";
import { getInitials } from "@/lib/utils";
import type { Profile, UserIntent } from "@/lib/types";
import { Navbar } from "@/components/layout/navbar";

interface CandidatePreferencesPreview {
  preferred_locations: string[];
  food_preference: string | null;
  sleep_schedule: string | null;
  budget_min: number | null;
  budget_max: number | null;
}

interface Candidate {
  profile: Profile;
  preferences: CandidatePreferencesPreview | null;
  compatibility: { total: number; breakdown: Record<string, number> };
}

interface DiscoverCandidateRow {
  profile_id: string;
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  age: number | null;
  occupation: string | null;
  bio: string | null;
  intent: UserIntent | null;
  profile_created_at: string;
  profile_updated_at: string;
  has_preferences: boolean;
  preferred_locations_preview: string[] | null;
  food_preference: string | null;
  sleep_schedule: string | null;
  budget_min: number | null;
  budget_max: number | null;
  compatibility_total: number;
  compatibility_breakdown: Record<string, number> | null;
}

const INTENT_LABELS: Record<UserIntent, string> = {
  have_room: "Has a room",
  need_room: "Needs a room",
  find_roommate: "Finding a flatmate",
};

export default function DiscoverPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [actedIds, setActedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [matchBanner, setMatchBanner] = useState<string | null>(null);
  const [swiping, setSwiping] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  // Filter controls
  const [showFilters, setShowFilters] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const [intentFilter, setIntentFilter] = useState<string>("");
  const [foodFilter, setFoodFilter] = useState<string>("");
  const [sleepFilter, setSleepFilter] = useState<string>("");
  const [maxBudgetFilter, setMaxBudgetFilter] = useState<string>("");
  const [minScoreFilter, setMinScoreFilter] = useState<number>(0);

  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const fetchCandidates = useCallback(async (): Promise<Candidate[]> => {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!user) {
      router.replace("/auth/login?redirect=/discover");
      return [];
    }

    const { data: rows, error } = await supabase.rpc("get_discover_candidates", {
      p_limit: 50,
    });

    if (error) {
      throw error;
    }
    if (!rows) {
      return [];
    }

    return (rows as DiscoverCandidateRow[]).map((row) => ({
      profile: {
        id: row.profile_id,
        user_id: row.user_id,
        full_name: row.full_name,
        avatar_url: row.avatar_url,
        age: row.age,
        occupation: row.occupation,
        bio: row.bio,
        intent: row.intent,
        onboarding_completed: true,
        created_at: row.profile_created_at,
        updated_at: row.profile_updated_at,
      },
      preferences: row.has_preferences
        ? {
          preferred_locations: row.preferred_locations_preview || [],
          food_preference: row.food_preference,
          sleep_schedule: row.sleep_schedule,
          budget_min: row.budget_min,
          budget_max: row.budget_max,
        }
        : null,
      compatibility: {
        total: row.compatibility_total ?? 0,
        breakdown: row.compatibility_breakdown ?? {},
      },
    }));
  }, [router, supabase]);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setActionError(null);
    try {
      const next = await fetchCandidates();
      setActedIds([]);
      setCandidates(next);
    } catch (err) {
      setLoadError(
        extractErrorMessage(
          err,
          "Unable to load roommate recommendations right now. Please try again."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [fetchCandidates]);

  useEffect(() => {
    let cancelled = false;
    void fetchCandidates()
      .then((next) => {
        if (cancelled) return;
        setLoadError(null);
        setActedIds([]);
        setCandidates(next);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          extractErrorMessage(
            err,
            "Unable to load roommate recommendations right now. Please try again."
          )
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [fetchCandidates]);

  const filteredCandidates = useMemo(() => {
    const actedSet = new Set(actedIds);
    const cityNeedle = cityQuery.trim().toLowerCase();
    const parsedMaxBudget = maxBudgetFilter.trim() ? Number(maxBudgetFilter) : null;

    return candidates.filter((candidate) => {
      if (actedSet.has(candidate.profile.user_id)) return false;
      if (intentFilter && candidate.profile.intent !== intentFilter) return false;
      if (minScoreFilter > 0 && candidate.compatibility.total < minScoreFilter) return false;

      if (cityNeedle) {
        const locs = candidate.preferences?.preferred_locations ?? [];
        const matchesCity = locs.some((loc) => loc.toLowerCase().includes(cityNeedle));
        if (!matchesCity) return false;
      }

      if (foodFilter && candidate.preferences?.food_preference !== foodFilter) {
        return false;
      }

      if (sleepFilter && candidate.preferences?.sleep_schedule !== sleepFilter) {
        return false;
      }

      if (
        parsedMaxBudget !== null &&
        !Number.isNaN(parsedMaxBudget) &&
        parsedMaxBudget > 0 &&
        candidate.preferences?.budget_min != null &&
        candidate.preferences.budget_min > parsedMaxBudget
      ) {
        return false;
      }

      return true;
    });
  }, [
    actedIds,
    candidates,
    cityQuery,
    foodFilter,
    intentFilter,
    maxBudgetFilter,
    minScoreFilter,
    sleepFilter,
  ]);

  const unswipedCount = useMemo(() => {
    const actedSet = new Set(actedIds);
    return candidates.filter((c) => !actedSet.has(c.profile.user_id)).length;
  }, [actedIds, candidates]);

  const hasActiveFilters = Boolean(
    cityQuery.trim() ||
      intentFilter ||
      foodFilter ||
      sleepFilter ||
      maxBudgetFilter.trim() ||
      minScoreFilter > 0
  );

  function resetFilters() {
    setCityQuery("");
    setIntentFilter("");
    setFoodFilter("");
    setSleepFilter("");
    setMaxBudgetFilter("");
    setMinScoreFilter(0);
  }

  const current = filteredCandidates[0];

  async function handleSwipe(direction: "like" | "pass") {
    const candidate = current;
    if (!candidate || swiping) return;

    setSwiping(true);
    setActionError(null);
    setMatchBanner(null);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) {
        router.replace("/auth/login?redirect=/discover");
        return;
      }

      // Record swipe
      const { error: swipeError } = await supabase.from("swipes").upsert({
        swiper_id: user.id,
        swiped_id: candidate.profile.user_id,
        direction,
      }, { onConflict: "swiper_id,swiped_id" });

      if (swipeError) throw swipeError;

      // If liked, check for mutual match
      if (direction === "like") {
        const { data: matchId, error: matchError } = await supabase.rpc("create_match_if_mutual", {
          p_swiper: user.id,
          p_swiped: candidate.profile.user_id,
        });

        if (matchError) throw matchError;
        if (matchId) {
          setMatchBanner(`It's a match with ${candidate.profile.full_name}!`);
        }
      }

      setActedIds((prev) => [...prev, candidate.profile.user_id]);
      setShowDetails(false);
    } catch (err) {
      setActionError(
        extractErrorMessage(err, "Could not record your action. Please try again.")
      );
    } finally {
      setSwiping(false);
    }
  }

  async function handleBlockCurrent() {
    const candidate = current;
    if (!candidate || swiping) return;

    setSwiping(true);
    setActionError(null);
    setMatchBanner(null);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) {
        router.replace("/auth/login?redirect=/discover");
        return;
      }

      const { error: blockError } = await supabase.from("user_blocks").insert({
        blocker_id: user.id,
        blocked_id: candidate.profile.user_id,
      });

      if (blockError && blockError.code !== "23505") {
        throw blockError;
      }

      setActedIds((prev) => [...prev, candidate.profile.user_id]);
      setShowDetails(false);
    } catch (err) {
      setActionError(
        extractErrorMessage(err, "Could not block this user. Please try again.")
      );
    } finally {
      setSwiping(false);
    }
  }

  const scoreColor = (score: number) =>
    score >= 70 ? "text-green-600 bg-green-100" : score >= 50 ? "text-amber-600 bg-amber-100" : "text-[var(--color-text-muted)] bg-[var(--color-surface-secondary)]";

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-lg mx-auto px-4 py-10">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">Discover Roommates</h1>
              <p className="text-sm text-[var(--color-text-muted)] mt-1">
                {filteredCandidates.length > 0
                  ? `${filteredCandidates.length} compatible ${filteredCandidates.length === 1 ? "person" : "people"} shown`
                  : "Explore compatible roommates"}
              </p>
            </div>
            <Button
              type="button"
              variant={showFilters || hasActiveFilters ? "default" : "outline"}
              size="sm"
              onClick={() => setShowFilters((v) => !v)}
              className="gap-1.5 shrink-0"
            >
              <SlidersHorizontal size={14} />
              Filters{hasActiveFilters ? " •" : ""}
            </Button>
          </div>

          {showFilters && (
            <div className="mb-6 rounded-[14px] border border-[var(--color-border)] bg-white p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="Area or city (e.g. Indiranagar)"
                  className="h-9 text-xs"
                />
                <Input
                  type="number"
                  min={1000}
                  value={maxBudgetFilter}
                  onChange={(e) => setMaxBudgetFilter(e.target.value)}
                  placeholder="Max min-budget (₹)"
                  className="h-9 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <select
                  aria-label="Filter by intent"
                  value={intentFilter}
                  onChange={(e) => setIntentFilter(e.target.value)}
                  className="h-9 rounded-[8px] border border-[var(--color-border)] bg-white px-2.5 text-xs text-[var(--color-text-primary)]"
                >
                  <option value="">Any goal</option>
                  <option value="have_room">Has room</option>
                  <option value="need_room">Needs room</option>
                  <option value="find_roommate">Flatmate</option>
                </select>

                <select
                  aria-label="Filter by food preference"
                  value={foodFilter}
                  onChange={(e) => setFoodFilter(e.target.value)}
                  className="h-9 rounded-[8px] border border-[var(--color-border)] bg-white px-2.5 text-xs text-[var(--color-text-primary)]"
                >
                  <option value="">Any food</option>
                  <option value="vegetarian">Vegetarian</option>
                  <option value="non_vegetarian">Non-veg</option>
                  <option value="vegan">Vegan</option>
                  <option value="no_preference">No pref</option>
                </select>

                <select
                  aria-label="Filter by sleep schedule"
                  value={sleepFilter}
                  onChange={(e) => setSleepFilter(e.target.value)}
                  className="h-9 rounded-[8px] border border-[var(--color-border)] bg-white px-2.5 text-xs text-[var(--color-text-primary)]"
                >
                  <option value="">Any sleep</option>
                  <option value="early_bird">Early bird</option>
                  <option value="night_owl">Night owl</option>
                  <option value="flexible">Flexible</option>
                </select>

                <select
                  aria-label="Filter by minimum compatibility"
                  value={String(minScoreFilter)}
                  onChange={(e) => setMinScoreFilter(Number(e.target.value))}
                  className="h-9 rounded-[8px] border border-[var(--color-border)] bg-white px-2.5 text-xs text-[var(--color-text-primary)]"
                >
                  <option value="0">Any score</option>
                  <option value="50">50%+ match</option>
                  <option value="70">70%+ match</option>
                  <option value="80">80%+ match</option>
                </select>
              </div>

              {hasActiveFilters && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-xs font-medium text-[var(--color-accent)] hover:underline cursor-pointer"
                  >
                    Reset filters
                  </button>
                </div>
              )}
            </div>
          )}

          {matchBanner && (
            <div className="mb-4 rounded-[12px] border border-[var(--color-plum-200)] bg-[var(--color-plum-50)] px-4 py-3 flex items-center justify-between gap-3 text-sm text-[var(--color-text-primary)]">
              <span>{matchBanner}</span>
              <Link href="/matches" className="text-xs font-semibold text-[var(--color-accent)] hover:underline shrink-0">
                View Matches
              </Link>
            </div>
          )}

          {actionError && (
            <div role="alert" className="mb-4 rounded-[12px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {actionError}
            </div>
          )}

          {loading ? (
            <div className="bg-white rounded-[20px] border border-[var(--color-border)] h-[500px] flex items-center justify-center">
              <div className="text-center">
                <div className="w-10 h-10 rounded-full bg-[var(--color-plum-100)] animate-pulse mx-auto mb-3" />
                <p className="text-sm text-[var(--color-text-muted)]">Loading profiles…</p>
              </div>
            </div>
          ) : loadError ? (
            <div className="rounded-[20px] border border-red-200 bg-red-50 p-10 text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                <AlertCircle size={22} className="text-red-600" />
              </div>
              <h2 className="font-semibold text-base text-red-700 mb-1">
                Unable to load Discover profiles
              </h2>
              <p className="text-sm text-red-600 mb-6">{loadError}</p>
              <Button variant="outline" size="sm" onClick={() => void handleRefresh()} className="gap-2">
                <RefreshCw size={14} />
                Try Again
              </Button>
            </div>
          ) : !current ? (
            <div className="bg-white rounded-[20px] border border-[var(--color-border)] p-12 text-center">
              <div className="w-14 h-14 rounded-full bg-[var(--color-plum-100)] flex items-center justify-center mx-auto mb-5">
                <Users className="text-[var(--color-accent)]" size={24} />
              </div>
              <h3 className="font-semibold text-lg mb-2">
                {unswipedCount > 0 && hasActiveFilters
                  ? "No candidates match your filters"
                  : "You're all caught up"}
              </h3>
              <p className="text-sm text-[var(--color-text-muted)] mb-6">
                {unswipedCount > 0 && hasActiveFilters
                  ? `There ${unswipedCount === 1 ? "is" : "are"} ${unswipedCount} more profile${unswipedCount === 1 ? "" : "s"} outside your current filters.`
                  : "No more profiles to explore right now. Check back later or update your preferences."}
              </p>
              <div className="flex flex-wrap justify-center gap-2.5">
                {unswipedCount > 0 && hasActiveFilters ? (
                  <Button size="sm" onClick={resetFilters}>
                    Reset Filters
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" onClick={handleRefresh}>
                    Refresh
                  </Button>
                )}
                <Link href="/profile#preferences">
                  <Button variant="outline" size="sm">
                    Update Preferences
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-[20px] border border-[var(--color-border)] overflow-hidden">
              {/* Profile header */}
              <div className="relative bg-[var(--color-plum-50)] p-8 pb-6">
                <div className="flex items-start gap-4">
                  <Avatar className="w-20 h-20 border-4 border-white shadow-md">
                    <AvatarImage src={current.profile.avatar_url || undefined} />
                    <AvatarFallback className="text-xl">{getInitials(current.profile.full_name)}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold leading-tight">{current.profile.full_name}</h2>
                      {current.profile.intent && (
                        <Badge variant="outline" className="text-[10px] bg-white">
                          {INTENT_LABELS[current.profile.intent]}
                        </Badge>
                      )}
                    </div>
                    {current.profile.age && (
                      <p className="text-sm text-[var(--color-text-muted)]">{current.profile.age} years old</p>
                    )}
                    {current.profile.occupation && (
                      <div className="flex items-center gap-1.5 mt-1 text-sm text-[var(--color-text-secondary)]">
                        <Briefcase size={13} />
                        <span>{current.profile.occupation}</span>
                      </div>
                    )}
                  </div>

                  {/* Compatibility score */}
                  <div className={`px-3 py-1.5 rounded-full text-sm font-bold ${scoreColor(current.compatibility.total)}`}>
                    {current.compatibility.total}%
                  </div>
                </div>

                {current.profile.bio && (
                  <p className="mt-4 text-sm text-[var(--color-text-secondary)] leading-relaxed line-clamp-3">
                    {current.profile.bio}
                  </p>
                )}
              </div>

              {/* Preferences */}
              <div className="p-5 border-t border-[var(--color-border-subtle)]">
                {current.preferences ? (
                  <div className="grid grid-cols-2 gap-3">
                    {current.preferences.preferred_locations?.length > 0 && (
                      <div className="flex items-start gap-2 text-sm">
                        <MapPin size={14} className="text-[var(--color-text-muted)] mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">Looking in</p>
                          <p className="font-medium text-xs line-clamp-1">
                            {current.preferences.preferred_locations.slice(0, 2).join(", ")}
                          </p>
                        </div>
                      </div>
                    )}
                    {current.preferences.food_preference && (
                      <div className="flex items-start gap-2 text-sm">
                        <Utensils size={14} className="text-[var(--color-text-muted)] mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">Food</p>
                          <p className="font-medium text-xs capitalize">
                            {current.preferences.food_preference.replace("_", " ")}
                          </p>
                        </div>
                      </div>
                    )}
                    {current.preferences.sleep_schedule && (
                      <div className="flex items-start gap-2 text-sm">
                        <Moon size={14} className="text-[var(--color-text-muted)] mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">Sleep</p>
                          <p className="font-medium text-xs capitalize">
                            {current.preferences.sleep_schedule.replace("_", " ")}
                          </p>
                        </div>
                      </div>
                    )}
                    {current.preferences.budget_max && (
                      <div className="flex items-start gap-2 text-sm">
                        <Info size={14} className="text-[var(--color-text-muted)] mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs text-[var(--color-text-muted)]">Budget</p>
                          <p className="font-medium text-xs">
                            ₹{current.preferences.budget_min?.toLocaleString("en-IN") ?? "?"} – ₹{current.preferences.budget_max.toLocaleString("en-IN")}/mo
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--color-text-muted)]">No preferences specified.</p>
                )}
              </div>

              {/* Compatibility breakdown */}
              {showDetails && (
                <div className="px-5 pb-4 border-t border-[var(--color-border-subtle)]">
                  <p className="text-xs font-semibold text-[var(--color-text-muted)] mb-3 mt-4">Compatibility Breakdown</p>
                  <div className="space-y-2">
                    {Object.entries(current.compatibility.breakdown).map(([key, value]) => (
                      <div key={key} className="flex items-center gap-3">
                        <span className="text-xs text-[var(--color-text-muted)] w-24 capitalize">{key}</span>
                        <div className="flex-1 h-1.5 bg-[var(--color-border)] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[var(--color-accent)] rounded-full"
                            style={{ width: `${Math.round(value * 100)}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium text-[var(--color-text-secondary)] w-8 text-right">
                          {Math.round(value * 100)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="p-5 border-t border-[var(--color-border-subtle)] flex items-center gap-3">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-12 w-12 rounded-full border-2 border-red-200 text-red-500 hover:bg-red-50"
                  onClick={() => handleSwipe("pass")}
                  disabled={swiping}
                >
                  <X size={20} />
                </Button>

                <button
                  onClick={() => setShowDetails(!showDetails)}
                  className="flex-1 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-accent)] transition-colors text-center"
                >
                  {showDetails ? "Hide details" : "View compatibility"}
                </button>

                <Button
                  size="icon"
                  className="h-12 w-12 rounded-full border-2 border-green-200 bg-green-50 text-green-600 hover:bg-green-100"
                  onClick={() => handleSwipe("like")}
                  disabled={swiping}
                >
                  <Heart size={20} fill="currentColor" />
                </Button>
              </div>

              {/* Progress & Safety actions */}
              <div className="px-5 pb-4 space-y-3">
                <div className="h-1 bg-[var(--color-border)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[var(--color-accent)] rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, (1 / filteredCandidates.length) * 100)}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)]">
                  <span>{filteredCandidates.length} remaining</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={swiping}
                      onClick={() => void handleBlockCurrent()}
                      className="inline-flex items-center gap-1 hover:text-[var(--color-error)] transition-colors cursor-pointer"
                    >
                      <Ban size={12} />
                      Block
                    </button>
                    <Link
                      href={`/report?type=user&id=${current.profile.user_id}`}
                      className="inline-flex items-center gap-1 hover:text-[var(--color-error)] transition-colors"
                    >
                      <Flag size={12} />
                      Report
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
