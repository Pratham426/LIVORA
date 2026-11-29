"use client";

import { useState, useMemo } from "react";
import { Loader2, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import type {
  CleanlinessLevel,
  FoodPreference,
  PetsPreference,
  SleepSchedule,
  SmokingPreference,
  SocialLifestyle,
  UserPreferences,
} from "@/lib/types";

interface PreferencesFormProps {
  userId: string;
  initialPreferences: UserPreferences | null;
}

const FOOD_OPTIONS: Array<{ value: FoodPreference; label: string }> = [
  { value: "vegetarian", label: "Vegetarian" },
  { value: "non_vegetarian", label: "Non-veg" },
  { value: "vegan", label: "Vegan" },
  { value: "no_preference", label: "No preference" },
];

const SMOKING_OPTIONS: Array<{ value: SmokingPreference; label: string }> = [
  { value: "non_smoker", label: "Non-smoker" },
  { value: "smoker", label: "Smoker" },
  { value: "outdoor_only", label: "Outdoor only" },
  { value: "no_preference", label: "No preference" },
];

const SLEEP_OPTIONS: Array<{ value: SleepSchedule; label: string }> = [
  { value: "early_bird", label: "Early bird" },
  { value: "night_owl", label: "Night owl" },
  { value: "flexible", label: "Flexible" },
];

const CLEANLINESS_OPTIONS: Array<{ value: CleanlinessLevel; label: string }> = [
  { value: "very_clean", label: "Very clean" },
  { value: "clean", label: "Clean" },
  { value: "moderate", label: "Moderate" },
  { value: "relaxed", label: "Relaxed" },
];

const SOCIAL_OPTIONS: Array<{ value: SocialLifestyle; label: string }> = [
  { value: "homebody", label: "Homebody" },
  { value: "social", label: "Social" },
  { value: "moderate", label: "Moderate" },
  { value: "varies", label: "Varies" },
];

const PETS_OPTIONS: Array<{ value: PetsPreference; label: string }> = [
  { value: "has_pets", label: "I have pets" },
  { value: "loves_pets", label: "Love pets" },
  { value: "no_pets", label: "No pets please" },
  { value: "no_preference", label: "No preference" },
];

export function PreferencesForm({ userId, initialPreferences }: PreferencesFormProps) {
  const supabase = useMemo(() => createClient(), []);

  const [budgetMin, setBudgetMin] = useState(
    initialPreferences?.budget_min ? String(initialPreferences.budget_min) : ""
  );
  const [budgetMax, setBudgetMax] = useState(
    initialPreferences?.budget_max ? String(initialPreferences.budget_max) : ""
  );
  const [locationsInput, setLocationsInput] = useState(
    initialPreferences?.preferred_locations?.join(", ") ?? ""
  );
  const [moveInDate, setMoveInDate] = useState(initialPreferences?.move_in_date ?? "");
  const [foodPreference, setFoodPreference] = useState<FoodPreference>(
    initialPreferences?.food_preference ?? "no_preference"
  );
  const [smokingPreference, setSmokingPreference] = useState<SmokingPreference>(
    initialPreferences?.smoking_preference ?? "no_preference"
  );
  const [sleepSchedule, setSleepSchedule] = useState<SleepSchedule>(
    initialPreferences?.sleep_schedule ?? "flexible"
  );
  const [cleanliness, setCleanliness] = useState<CleanlinessLevel>(
    initialPreferences?.cleanliness ?? "moderate"
  );
  const [socialLifestyle, setSocialLifestyle] = useState<SocialLifestyle>(
    initialPreferences?.social_lifestyle ?? "moderate"
  );
  const [pets, setPets] = useState<PetsPreference>(
    initialPreferences?.pets ?? "no_preference"
  );
  const [workFromHome, setWorkFromHome] = useState<boolean>(
    Boolean(initialPreferences?.work_from_home)
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsedMin = budgetMin.trim() ? Number(budgetMin) : null;
    const parsedMax = budgetMax.trim() ? Number(budgetMax) : null;

    if (parsedMin !== null && (Number.isNaN(parsedMin) || parsedMin < 1000)) {
      setError("Minimum budget must be at least ₹1,000.");
      return;
    }
    if (parsedMax !== null && (Number.isNaN(parsedMax) || parsedMax < 1000)) {
      setError("Maximum budget must be at least ₹1,000.");
      return;
    }
    if (parsedMin !== null && parsedMax !== null && parsedMax < parsedMin) {
      setError("Maximum budget must be greater than or equal to minimum budget.");
      return;
    }

    const cleanedLocations = locationsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      const { error: upsertError } = await supabase
        .from("user_preferences")
        .upsert(
          {
            user_id: userId,
            budget_min: parsedMin,
            budget_max: parsedMax,
            preferred_locations: cleanedLocations,
            move_in_date: moveInDate.trim() || null,
            food_preference: foodPreference,
            smoking_preference: smokingPreference,
            sleep_schedule: sleepSchedule,
            cleanliness,
            social_lifestyle: socialLifestyle,
            pets,
            work_from_home: workFromHome,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );

      if (upsertError) {
        setError(upsertError.message || "Could not update lifestyle preferences.");
        return;
      }

      setSuccess("Preferences updated. Your Discover matches will reflect these changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      id="preferences"
      onSubmit={handleSave}
      className="rounded-[16px] border border-[var(--color-border)] bg-white p-8 space-y-6"
    >
      <div className="flex items-start gap-3 pb-2 border-b border-[var(--color-border-subtle)]">
        <div className="w-9 h-9 rounded-xl bg-[var(--color-plum-50)] text-[var(--color-accent)] flex items-center justify-center shrink-0">
          <SlidersHorizontal size={17} />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Roommate &amp; Lifestyle Preferences
          </h2>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Keep these updated to improve compatibility scores on Discover.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="pref_budget_min">Min budget (₹/mo)</Label>
          <Input
            id="pref_budget_min"
            type="number"
            min={1000}
            value={budgetMin}
            onChange={(e) => setBudgetMin(e.target.value)}
            placeholder="e.g. 8000"
            disabled={saving}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pref_budget_max">Max budget (₹/mo)</Label>
          <Input
            id="pref_budget_max"
            type="number"
            min={1000}
            value={budgetMax}
            onChange={(e) => setBudgetMax(e.target.value)}
            placeholder="e.g. 18000"
            disabled={saving}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="pref_locations">Preferred locations</Label>
          <Input
            id="pref_locations"
            value={locationsInput}
            onChange={(e) => setLocationsInput(e.target.value)}
            placeholder="Koramangala, Indiranagar, HSR"
            disabled={saving}
          />
          <p className="text-xs text-[var(--color-text-muted)]">Separate multiple areas with commas.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pref_move_in">Target move-in date</Label>
          <Input
            id="pref_move_in"
            type="date"
            value={moveInDate}
            onChange={(e) => setMoveInDate(e.target.value)}
            disabled={saving}
          />
        </div>
      </div>

      {/* Choice pills */}
      <div className="space-y-5 pt-1">
        <div>
          <Label className="mb-2 block">Food preference</Label>
          <div className="flex flex-wrap gap-2">
            {FOOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFoodPreference(opt.value)}
                disabled={saving}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  foodPreference === opt.value
                    ? "border-[var(--color-accent)] bg-[var(--color-plum-100)] text-[var(--color-accent)]"
                    : "border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:border-[var(--color-plum-300)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="mb-2 block">Smoking</Label>
          <div className="flex flex-wrap gap-2">
            {SMOKING_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSmokingPreference(opt.value)}
                disabled={saving}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  smokingPreference === opt.value
                    ? "border-[var(--color-accent)] bg-[var(--color-plum-100)] text-[var(--color-accent)]"
                    : "border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:border-[var(--color-plum-300)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="mb-2 block">Sleep schedule</Label>
          <div className="flex flex-wrap gap-2">
            {SLEEP_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSleepSchedule(opt.value)}
                disabled={saving}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  sleepSchedule === opt.value
                    ? "border-[var(--color-accent)] bg-[var(--color-plum-100)] text-[var(--color-accent)]"
                    : "border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:border-[var(--color-plum-300)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="mb-2 block">Cleanliness</Label>
          <div className="flex flex-wrap gap-2">
            {CLEANLINESS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCleanliness(opt.value)}
                disabled={saving}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  cleanliness === opt.value
                    ? "border-[var(--color-accent)] bg-[var(--color-plum-100)] text-[var(--color-accent)]"
                    : "border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:border-[var(--color-plum-300)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="mb-2 block">Social lifestyle</Label>
          <div className="flex flex-wrap gap-2">
            {SOCIAL_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSocialLifestyle(opt.value)}
                disabled={saving}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  socialLifestyle === opt.value
                    ? "border-[var(--color-accent)] bg-[var(--color-plum-100)] text-[var(--color-accent)]"
                    : "border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:border-[var(--color-plum-300)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="mb-2 block">Pets</Label>
          <div className="flex flex-wrap gap-2">
            {PETS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPets(opt.value)}
                disabled={saving}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  pets === opt.value
                    ? "border-[var(--color-accent)] bg-[var(--color-plum-100)] text-[var(--color-accent)]"
                    : "border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:border-[var(--color-plum-300)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-[var(--color-text-primary)] cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={workFromHome}
            onChange={(e) => setWorkFromHome(e.target.checked)}
            disabled={saving}
            className="w-4 h-4 rounded border-[var(--color-border)] accent-[var(--color-accent)]"
          />
          <span>I primarily work or study from home</span>
        </label>
      </div>

      {error && (
        <div className="rounded-[8px] bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-[8px] bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
          {success}
        </div>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={saving} className="gap-2">
          {saving ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              Saving…
            </>
          ) : (
            "Save Preferences"
          )}
        </Button>
      </div>
    </form>
  );
}
