import type { UserPreferences } from "@/lib/types";

const WEIGHTS = {
  budget: 0.25,
  location: 0.20,
  food: 0.15,
  smoking: 0.15,
  moveInDate: 0.10,
  lifestyle: 0.15,
};

export function calculateCompatibility(
  user: UserPreferences,
  candidate: UserPreferences
): { total: number; breakdown: Record<string, number> } {
  const breakdown = {
    budget: scoreBudget(user, candidate),
    location: scoreLocation(user, candidate),
    food: scoreFood(user, candidate),
    smoking: scoreSmoking(user, candidate),
    moveInDate: scoreMoveInDate(user, candidate),
    lifestyle: scoreLifestyle(user, candidate),
  };

  const total = Math.round(
    breakdown.budget * WEIGHTS.budget * 100 +
    breakdown.location * WEIGHTS.location * 100 +
    breakdown.food * WEIGHTS.food * 100 +
    breakdown.smoking * WEIGHTS.smoking * 100 +
    breakdown.moveInDate * WEIGHTS.moveInDate * 100 +
    breakdown.lifestyle * WEIGHTS.lifestyle * 100
  );

  return { total: Math.min(total, 100), breakdown };
}

function scoreBudget(a: UserPreferences, b: UserPreferences): number {
  if (!a.budget_min && !a.budget_max && !b.budget_min && !b.budget_max) return 0.5;
  const aMin = a.budget_min ?? 0;
  const aMax = a.budget_max ?? Infinity;
  const bMin = b.budget_min ?? 0;
  const bMax = b.budget_max ?? Infinity;
  const overlapMin = Math.max(aMin, bMin);
  const overlapMax = Math.min(aMax === Infinity ? bMax : aMax, bMax === Infinity ? aMax : bMax);
  if (overlapMin <= overlapMax) return 1;
  const gap = overlapMin - overlapMax;
  const range = Math.max(aMax === Infinity ? bMax : aMax, bMax === Infinity ? aMax : bMax) - Math.min(aMin, bMin);
  return Math.max(0, 1 - gap / range);
}

function scoreLocation(a: UserPreferences, b: UserPreferences): number {
  if (!a.preferred_locations?.length || !b.preferred_locations?.length) return 0.5;
  const aLocs = a.preferred_locations.map((l) => l.toLowerCase().trim());
  const bLocs = b.preferred_locations.map((l) => l.toLowerCase().trim());
  const matches = aLocs.filter((l) => bLocs.some((bl) => bl.includes(l) || l.includes(bl)));
  return matches.length > 0 ? 1 : 0;
}

function scoreFood(a: UserPreferences, b: UserPreferences): number {
  if (a.food_preference === "no_preference" || b.food_preference === "no_preference") return 0.75;
  if (a.food_preference === b.food_preference) return 1;
  if (
    (a.food_preference === "vegetarian" && b.food_preference === "vegan") ||
    (a.food_preference === "vegan" && b.food_preference === "vegetarian")
  ) return 0.75;
  return 0.25;
}

function scoreSmoking(a: UserPreferences, b: UserPreferences): number {
  if (a.smoking_preference === "no_preference" || b.smoking_preference === "no_preference") return 0.75;
  if (a.smoking_preference === b.smoking_preference) return 1;
  if (a.smoking_preference === "non_smoker" && b.smoking_preference === "smoker") return 0;
  if (a.smoking_preference === "smoker" && b.smoking_preference === "non_smoker") return 0;
  return 0.5;
}

function scoreMoveInDate(a: UserPreferences, b: UserPreferences): number {
  if (!a.move_in_date || !b.move_in_date) return 0.5;
  const aDate = new Date(a.move_in_date).getTime();
  const bDate = new Date(b.move_in_date).getTime();
  const diffDays = Math.abs(aDate - bDate) / (1000 * 60 * 60 * 24);
  if (diffDays <= 7) return 1;
  if (diffDays <= 30) return 0.75;
  if (diffDays <= 60) return 0.5;
  if (diffDays <= 90) return 0.25;
  return 0;
}

function scoreLifestyle(a: UserPreferences, b: UserPreferences): number {
  let score = 0;
  let factors = 0;

  if (a.sleep_schedule && b.sleep_schedule) {
    factors++;
    if (a.sleep_schedule === b.sleep_schedule) score += 1;
    else if (a.sleep_schedule === "flexible" || b.sleep_schedule === "flexible") score += 0.75;
    else score += 0.25;
  }

  if (a.cleanliness && b.cleanliness) {
    factors++;
    const levels = ["relaxed", "moderate", "clean", "very_clean"];
    const diff = Math.abs(levels.indexOf(a.cleanliness) - levels.indexOf(b.cleanliness));
    score += [1, 0.75, 0.5, 0][diff] ?? 0;
  }

  if (a.social_lifestyle && b.social_lifestyle) {
    factors++;
    if (a.social_lifestyle === b.social_lifestyle) score += 1;
    else if (a.social_lifestyle === "moderate" || b.social_lifestyle === "moderate") score += 0.75;
    else score += 0.5;
  }

  if (a.pets && b.pets) {
    factors++;
    if (a.pets === "no_pets" && b.pets === "has_pets") score += 0.25;
    else if (a.pets === "has_pets" && b.pets === "no_pets") score += 0.25;
    else if (a.pets === b.pets) score += 1;
    else score += 0.75;
  }

  return factors === 0 ? 0.5 : score / factors;
}
