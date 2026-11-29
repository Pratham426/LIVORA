"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, ArrowLeft, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Logo } from "@/components/ui/logo";
import { createClient } from "@/lib/supabase/client";

type UserIntent = "have_room" | "need_room" | "find_roommate";

interface StepProps {
  onNext: (data: Partial<OnboardingData>) => void;
  onBack?: () => void;
  defaultValues?: Partial<OnboardingData>;
}

interface OnboardingData {
  full_name: string;
  age: number;
  occupation: string;
  bio: string;
  intent: UserIntent;
  budget_min: number;
  budget_max: number;
  preferred_locations: string;
  move_in_date: string;
  food_preference: string;
  smoking_preference: string;
  sleep_schedule: string;
  cleanliness: string;
  social_lifestyle: string;
  pets: string;
}

// Step 1: Intent selection
function IntentStep({ onNext }: StepProps) {
  const [selected, setSelected] = useState<UserIntent | null>(null);

  const intents = [
    {
      value: "have_room" as UserIntent,
      title: "I have a room / flat",
      description: "List your space and find a compatible roommate to join you.",
    },
    {
      value: "need_room" as UserIntent,
      title: "I need a room",
      description: "Browse available rooms and flats in your preferred area.",
    },
    {
      value: "find_roommate" as UserIntent,
      title: "Find a flatmate first",
      description: "Match with someone compatible before you rent together.",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-1">What are you looking for?</h2>
        <p className="text-sm text-[var(--color-text-muted)]">
          This helps us tailor your LIVORA experience.
        </p>
      </div>

      <div className="space-y-3">
        {intents.map((intent) => (
          <button
            key={intent.value}
            onClick={() => setSelected(intent.value)}
            className={`w-full text-left rounded-[12px] border p-4 transition-all ${
              selected === intent.value
                ? "border-[var(--color-accent)] bg-[var(--color-plum-50)]"
                : "border-[var(--color-border)] bg-white hover:border-[var(--color-plum-300)]"
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 transition-all ${
                  selected === intent.value
                    ? "border-[var(--color-accent)] bg-[var(--color-accent)]"
                    : "border-[var(--color-border)]"
                }`}
              >
                {selected === intent.value && <Check size={10} className="text-white" />}
              </div>
              <div>
                <p className="text-sm font-semibold">{intent.title}</p>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{intent.description}</p>
              </div>
            </div>
          </button>
        ))}
      </div>

      <Button
        onClick={() => selected && onNext({ intent: selected })}
        disabled={!selected}
        className="w-full gap-2"
        size="lg"
      >
        Continue <ArrowRight size={16} />
      </Button>
    </div>
  );
}

// Step 2: Basic profile
const profileSchema = z.object({
  full_name: z.string().min(2, "Name required"),
  age: z.coerce.number().min(18, "Must be 18+").max(80),
  occupation: z.string().min(2, "Occupation required"),
  bio: z.string().max(300, "Max 300 characters").optional(),
});
type ProfileFormData = z.infer<typeof profileSchema>;

function ProfileStep({ onNext, onBack, defaultValues }: StepProps) {
  const { register, handleSubmit, formState: { errors } } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: defaultValues as ProfileFormData,
  });

  return (
    <form onSubmit={handleSubmit(onNext)} className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold mb-1">Your profile</h2>
        <p className="text-sm text-[var(--color-text-muted)]">
          Basic information shown to potential roommates.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="full_name">Full Name</Label>
        <Input id="full_name" placeholder="Priya Sharma" {...register("full_name")} />
        {errors.full_name && <p className="text-xs text-red-500">{errors.full_name.message}</p>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="age">Age</Label>
          <Input id="age" type="number" placeholder="25" {...register("age")} />
          {errors.age && <p className="text-xs text-red-500">{errors.age.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="occupation">Occupation</Label>
          <Input id="occupation" placeholder="Software Engineer" {...register("occupation")} />
          {errors.occupation && <p className="text-xs text-red-500">{errors.occupation.message}</p>}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="bio">About you <span className="text-[var(--color-text-muted)]">(optional)</span></Label>
        <Textarea id="bio" placeholder="A short introduction about yourself and your living style..." {...register("bio")} />
        {errors.bio && <p className="text-xs text-red-500">{errors.bio.message}</p>}
      </div>

      <div className="flex gap-3">
        {onBack && <Button type="button" variant="outline" onClick={onBack} size="lg" className="gap-2"><ArrowLeft size={16} /></Button>}
        <Button type="submit" className="flex-1 gap-2" size="lg">Continue <ArrowRight size={16} /></Button>
      </div>
    </form>
  );
}

// Step 3: Living preferences
const prefsSchema = z.object({
  budget_min: z.coerce.number().min(1000),
  budget_max: z.coerce.number().min(1000),
  preferred_locations: z.string().min(2, "Add at least one location"),
  move_in_date: z.string().min(1, "Required"),
});
type PrefsFormData = z.infer<typeof prefsSchema>;

function BudgetStep({ onNext, onBack, defaultValues }: StepProps) {
  const { register, handleSubmit, formState: { errors } } = useForm<PrefsFormData>({
    resolver: zodResolver(prefsSchema),
    defaultValues: defaultValues as PrefsFormData,
  });

  return (
    <form onSubmit={handleSubmit(onNext)} className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold mb-1">Budget & location</h2>
        <p className="text-sm text-[var(--color-text-muted)]">Help us find compatible matches.</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="budget_min">Min Budget (₹/month)</Label>
          <Input id="budget_min" type="number" placeholder="8000" {...register("budget_min")} />
          {errors.budget_min && <p className="text-xs text-red-500">{errors.budget_min.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="budget_max">Max Budget (₹/month)</Label>
          <Input id="budget_max" type="number" placeholder="15000" {...register("budget_max")} />
          {errors.budget_max && <p className="text-xs text-red-500">{errors.budget_max.message}</p>}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="preferred_locations">Preferred Areas / Locations</Label>
        <Input
          id="preferred_locations"
          placeholder="Koramangala, Indiranagar, HSR Layout"
          {...register("preferred_locations")}
        />
        <p className="text-xs text-[var(--color-text-muted)]">Separate multiple areas with commas</p>
        {errors.preferred_locations && <p className="text-xs text-red-500">{errors.preferred_locations.message}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="move_in_date">Preferred Move-in Date</Label>
        <Input id="move_in_date" type="date" {...register("move_in_date")} />
        {errors.move_in_date && <p className="text-xs text-red-500">{errors.move_in_date.message}</p>}
      </div>

      <div className="flex gap-3">
        {onBack && <Button type="button" variant="outline" onClick={onBack} size="lg"><ArrowLeft size={16} /></Button>}
        <Button type="submit" className="flex-1 gap-2" size="lg">Continue <ArrowRight size={16} /></Button>
      </div>
    </form>
  );
}

// Step 4: Lifestyle
type LifestyleData = Pick<OnboardingData, "food_preference" | "smoking_preference" | "sleep_schedule" | "cleanliness" | "social_lifestyle" | "pets">;

function LifestyleStep({ onNext, onBack, defaultValues }: StepProps) {
  const [prefs, setPrefs] = useState<Partial<LifestyleData>>(defaultValues || {});

  const options: Array<{
    key: keyof LifestyleData;
    label: string;
    choices: Array<{ value: string; label: string }>;
  }> = [
    {
      key: "food_preference",
      label: "Food preference",
      choices: [
        { value: "vegetarian", label: "Vegetarian" },
        { value: "non_vegetarian", label: "Non-veg" },
        { value: "vegan", label: "Vegan" },
        { value: "no_preference", label: "No preference" },
      ],
    },
    {
      key: "smoking_preference",
      label: "Smoking",
      choices: [
        { value: "non_smoker", label: "Non-smoker" },
        { value: "smoker", label: "Smoker" },
        { value: "outdoor_only", label: "Outdoor only" },
        { value: "no_preference", label: "No preference" },
      ],
    },
    {
      key: "sleep_schedule",
      label: "Sleep schedule",
      choices: [
        { value: "early_bird", label: "Early bird" },
        { value: "night_owl", label: "Night owl" },
        { value: "flexible", label: "Flexible" },
      ],
    },
    {
      key: "cleanliness",
      label: "Cleanliness",
      choices: [
        { value: "very_clean", label: "Very clean" },
        { value: "clean", label: "Clean" },
        { value: "moderate", label: "Moderate" },
        { value: "relaxed", label: "Relaxed" },
      ],
    },
    {
      key: "social_lifestyle",
      label: "Social lifestyle",
      choices: [
        { value: "homebody", label: "Homebody" },
        { value: "social", label: "Social" },
        { value: "moderate", label: "Moderate" },
        { value: "varies", label: "Varies" },
      ],
    },
    {
      key: "pets",
      label: "Pets",
      choices: [
        { value: "has_pets", label: "I have pets" },
        { value: "loves_pets", label: "Love pets" },
        { value: "no_pets", label: "No pets please" },
        { value: "no_preference", label: "No preference" },
      ],
    },
  ];

  const allSet = options.every((o) => prefs[o.key]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-1">Lifestyle preferences</h2>
        <p className="text-sm text-[var(--color-text-muted)]">
          Used to calculate roommate compatibility.
        </p>
      </div>

      <div className="space-y-5">
        {options.map((opt) => (
          <div key={opt.key}>
            <Label className="mb-2 block">{opt.label}</Label>
            <div className="flex flex-wrap gap-2">
              {opt.choices.map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, [opt.key]: choice.value }))}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                    prefs[opt.key] === choice.value
                      ? "border-[var(--color-accent)] bg-[var(--color-plum-100)] text-[var(--color-accent)]"
                      : "border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:border-[var(--color-plum-300)]"
                  }`}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-3">
        {onBack && <Button type="button" variant="outline" onClick={onBack} size="lg"><ArrowLeft size={16} /></Button>}
        <Button
          type="button"
          onClick={() => onNext(prefs)}
          disabled={!allSet}
          className="flex-1 gap-2"
          size="lg"
        >
          Complete Setup <ArrowRight size={16} />
        </Button>
      </div>
    </div>
  );
}

// ─── Main Onboarding Page ──────────────────────────────────────────────────────
export default function OnboardingPage() {
  const [step, setStep] = useState(0);
  const [data, setData] = useState<Partial<OnboardingData>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const supabase = createClient();

  const steps = ["Intent", "Profile", "Budget", "Lifestyle"];
  const totalSteps = steps.length;

  async function handleStepData(stepData: Partial<OnboardingData>) {
    const merged = { ...data, ...stepData };
    setData(merged);

    if (step < totalSteps - 1) {
      setStep((s) => s + 1);
      return;
    }

    // Final step — save to Supabase
    setSaving(true);
    setError(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // 1. Normalize preferences data
      const cleanedLocations = merged.preferred_locations
        ? merged.preferred_locations
            .split(",")
            .map((l) => l.trim())
            .filter(Boolean)
        : [];
      const normalizedMoveInDate = merged.move_in_date?.trim() ? merged.move_in_date.trim() : null;

      // 2. Save user_preferences successfully FIRST
      const { error: prefsError } = await supabase.from("user_preferences").upsert({
        user_id: user.id,
        budget_min: merged.budget_min ?? null,
        budget_max: merged.budget_max ?? null,
        preferred_locations: cleanedLocations,
        move_in_date: normalizedMoveInDate,
        food_preference: merged.food_preference || "no_preference",
        smoking_preference: merged.smoking_preference || "no_preference",
        sleep_schedule: merged.sleep_schedule || "flexible",
        cleanliness: merged.cleanliness || "moderate",
        social_lifestyle: merged.social_lifestyle || "moderate",
        pets: merged.pets || "no_preference",
      }, { onConflict: "user_id" });

      if (prefsError) throw prefsError;

      // 3. Mark profile onboarding_completed ONLY after preferences save succeeds
      const { error: profileError } = await supabase.from("profiles").upsert({
        user_id: user.id,
        full_name: merged.full_name?.trim() || "User",
        age: merged.age ?? null,
        occupation: merged.occupation?.trim() || null,
        bio: merged.bio?.trim() || null,
        intent: merged.intent || null,
        onboarding_completed: true,
      }, { onConflict: "user_id" });

      if (profileError) throw profileError;

      router.push("/dashboard");
    } catch (err: unknown) {
      let errorMessage = "Something went wrong. Please try again.";
      if (typeof err === "object" && err !== null) {
        const postgrestErr = err as { message?: string; details?: string; hint?: string; code?: string };
        if (postgrestErr.message) {
          errorMessage = postgrestErr.message;
          if (postgrestErr.hint) {
            errorMessage += ` (${postgrestErr.hint})`;
          }
        }
      } else if (typeof err === "string") {
        errorMessage = err;
      } else if (err instanceof Error) {
        errorMessage = err.message;
      }
      setError(errorMessage);
      setSaving(false);
    }
  }

  const stepComponents = [
    <IntentStep key="intent" onNext={handleStepData} defaultValues={data} />,
    <ProfileStep key="profile" onNext={handleStepData} onBack={() => setStep(0)} defaultValues={data} />,
    <BudgetStep key="budget" onNext={handleStepData} onBack={() => setStep(1)} defaultValues={data} />,
    <LifestyleStep key="lifestyle" onNext={handleStepData} onBack={() => setStep(2)} defaultValues={data} />,
  ];

  return (
    <div className="min-h-screen bg-[var(--color-background)] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex items-center justify-center mb-8">
          <Logo size="lg" priority />
        </div>

        {/* Progress */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-[var(--color-text-muted)]">
              Step {step + 1} of {totalSteps}
            </span>
            <span className="text-xs text-[var(--color-text-muted)] font-medium">
              {steps[step]}
            </span>
          </div>
          <div className="h-1.5 bg-[var(--color-border)] rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--color-accent)] rounded-full transition-all duration-300"
              style={{ width: `${((step + 1) / totalSteps) * 100}%` }}
            />
          </div>
        </div>

        {/* Step content */}
        <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-8">
          {saving ? (
            <div className="text-center py-8">
              <div className="w-12 h-12 rounded-full bg-[var(--color-plum-100)] flex items-center justify-center mx-auto mb-4 animate-pulse">
                <span className="text-[var(--color-accent)] font-bold">L</span>
              </div>
              <p className="font-medium">Setting up your profile…</p>
              <p className="text-sm text-[var(--color-text-muted)] mt-1">Almost ready.</p>
            </div>
          ) : (
            stepComponents[step]
          )}

          {error && (
            <div className="mt-4 rounded-[8px] bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
