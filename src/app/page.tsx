import Link from "next/link";
import {
  Home,
  Search,
  Users,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Star,
  UtensilsCrossed,
  Moon,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import {
  FadeIn,
  StaggerContainer,
  StaggerItem,
  HoverLiftCard,
  MatchHarmonyPreview,
} from "@/components/home/home-motion";

// ─── Center-Aligned Hero Section ─────────────────────────────────────────────
function Hero() {
  return (
    <section className="relative min-h-[92vh] flex items-center justify-center pt-28 pb-20 overflow-hidden bg-[var(--color-background)]">
      {/* Architectural subtle ambient background pattern */}
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 15%, var(--color-plum-100) 0%, transparent 60%),
            radial-gradient(circle at 15% 50%, var(--color-plum-50) 0%, transparent 45%),
            radial-gradient(circle at 85% 65%, var(--color-plum-50) 0%, transparent 45%)
          `,
        }}
      />

      {/* Subtle architectural grid lines */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage: `linear-gradient(to right, #1a1714 1px, transparent 1px), linear-gradient(to bottom, #1a1714 1px, transparent 1px)`,
          backgroundSize: "64px 64px",
        }}
      />

      <div className="relative max-w-5xl mx-auto px-6 w-full text-center flex flex-col items-center">
        {/* Eyebrow Pill */}
        <FadeIn delay={0.05} direction="down">
          <Badge variant="plum" className="mb-8 px-4 py-1.5 text-xs font-semibold gap-1.5 shadow-xs">
            <Sparkles size={13} className="text-[var(--color-accent)]" />
            <span>Roommate Matching &amp; Flat Discovery</span>
          </Badge>
        </FadeIn>

        {/* Main Heading - Strictly Center-Aligned */}
        <FadeIn delay={0.15} direction="up">
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold text-[var(--color-text-primary)] tracking-tight leading-[1.08] mb-6 max-w-4xl mx-auto text-balance">
            Your Next Home Starts
            <br />
            <span className="text-[var(--color-accent)] inline-block">With the Right People.</span>
          </h1>
        </FadeIn>

        {/* Subtitle Description - Strictly Center-Aligned */}
        <FadeIn delay={0.25} direction="up">
          <p className="text-lg sm:text-xl text-[var(--color-text-secondary)] max-w-2xl mx-auto leading-relaxed mb-10 text-balance font-normal">
            LIVORA connects you with compatible roommates and available flats — based on
            lifestyle, budget, and what actually matters to you.
          </p>
        </FadeIn>

        {/* CTA Buttons - Strictly Center-Aligned */}
        <FadeIn delay={0.35} direction="up">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto">
            <Link href="/auth/signup" className="w-full sm:w-auto">
              <Button size="xl" className="gap-2.5 group w-full sm:w-auto shadow-md shadow-[rgba(115,64,173,0.2)]">
                Find My Roommate
                <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
              </Button>
            </Link>
            <Link href="/listings" className="w-full sm:w-auto">
              <Button size="xl" variant="outline" className="gap-2.5 w-full sm:w-auto border-[var(--color-border-hover)]">
                <Search size={18} className="text-[var(--color-text-secondary)]" />
                Explore Available Flats
              </Button>
            </Link>
          </div>
        </FadeIn>

        {/* Trust Indicators - Strictly Center-Aligned */}
        <FadeIn delay={0.45} direction="up">
          <div className="mt-14 pt-8 border-t border-[var(--color-border)]/80 flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-sm text-[var(--color-text-muted)] font-medium">
            <div className="flex items-center gap-2">
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-plum-100)] text-[var(--color-accent)]">
                <CheckCircle2 size={13} />
              </div>
              <span>Verified listings</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-plum-100)] text-[var(--color-accent)]">
                <Sparkles size={13} />
              </div>
              <span>Compatibility scoring</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-plum-100)] text-[var(--color-accent)]">
                <ShieldCheck size={13} />
              </div>
              <span>Real-time messaging</span>
            </div>
          </div>
        </FadeIn>
      </div>
    </section>
  );
}

// ─── Section A: Three Intents ────────────────────────────────────────────────
const intents = [
  {
    icon: Home,
    tag: "For Room Providers",
    title: "I Have a Room",
    description:
      "List your room or flat, set your preferred roommate criteria, and find the right person to share your space with.",
    cta: "List Your Room",
    href: "/listings/create",
    highlight: false,
  },
  {
    icon: Search,
    tag: "For Seekers",
    title: "I Need a Room",
    description:
      "Browse available rooms and flats in your preferred area. Filter by budget, amenities, and roommate preferences.",
    cta: "Browse Listings",
    href: "/listings",
    highlight: false,
  },
  {
    icon: Users,
    tag: "For Mutual Co-living",
    title: "Find a Flatmate First",
    description:
      "Match with someone compatible before you rent together. Find your ideal co-renter through shared preferences.",
    cta: "Discover People",
    href: "/discover",
    highlight: true,
  },
];

function IntentSection() {
  return (
    <section className="py-28 bg-white border-y border-[var(--color-border)]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-18">
          <Badge variant="plum" className="mb-4">Tailored Experiences</Badge>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-text-primary)] mb-4">
            What describes you?
          </h2>
          <p className="text-[var(--color-text-secondary)] text-base sm:text-lg leading-relaxed">
            LIVORA supports three distinct living situations, each with its own tailored experience.
          </p>
        </div>

        <StaggerContainer className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {intents.map((intent) => (
            <StaggerItem key={intent.title}>
              <HoverLiftCard className="h-full">
                <div
                  className={`h-full rounded-2xl border p-8 flex flex-col transition-all duration-200 relative ${
                    intent.highlight
                      ? "bg-gradient-to-b from-[var(--color-plum-50)]/50 to-white border-[var(--color-plum-200)] shadow-md shadow-stone-200/50"
                      : "bg-[var(--color-surface-secondary)]/40 hover:bg-white border-[var(--color-border)] hover:border-[var(--color-border-hover)] hover:shadow-md hover:shadow-stone-200/40"
                  }`}
                >
                  <div className="flex items-center justify-between mb-6">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
                        intent.highlight
                          ? "bg-[var(--color-plum-100)] text-[var(--color-accent)] ring-1 ring-[var(--color-plum-200)]"
                          : "bg-white text-[var(--color-accent)] border border-[var(--color-border)] shadow-2xs"
                      }`}
                    >
                      <intent.icon size={22} />
                    </div>
                    <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--color-text-muted)]">
                      {intent.tag}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-[var(--color-text-primary)] mb-3">
                    {intent.title}
                  </h3>
                  <p className="text-[var(--color-text-secondary)] text-sm leading-relaxed flex-1 mb-8">
                    {intent.description}
                  </p>

                  <Link href={intent.href} className="mt-auto">
                    <Button
                      variant={intent.highlight ? "default" : "outline"}
                      size="default"
                      className="gap-2 group w-full font-medium"
                    >
                      {intent.cta}
                      <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
                    </Button>
                  </Link>
                </div>
              </HoverLiftCard>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </div>
    </section>
  );
}

// ─── Section B: How It Works ─────────────────────────────────────────────────
const steps = [
  {
    step: "01",
    title: "Create Your Profile",
    description: "Sign up and complete your profile with your preferences, budget, and lifestyle habits.",
  },
  {
    step: "02",
    title: "Browse or Get Discovered",
    description: "Find rooms in your preferred areas, or let compatible roommates discover you.",
  },
  {
    step: "03",
    title: "Match & Connect",
    description: "When both parties like each other, a match is created. Start a conversation and move forward.",
  },
  {
    step: "04",
    title: "Find Your Home",
    description: "Chat, coordinate, and finalize your living arrangement — together.",
  },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className="py-28 bg-[var(--color-background)] relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-20">
          <Badge variant="plum" className="mb-4">Simple &amp; Guided</Badge>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-text-primary)] mb-4">
            How LIVORA Works
          </h2>
          <p className="text-[var(--color-text-secondary)] text-base sm:text-lg leading-relaxed">
            From profile to home in a few simple steps.
          </p>
        </div>

        <div className="relative">
          {/* Subtle horizontal connecting bar on desktop */}
          <div className="hidden lg:block absolute top-7 left-12 right-12 h-0.5 bg-gradient-to-r from-transparent via-[var(--color-plum-200)] to-transparent z-0" />

          <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 relative z-10">
            {steps.map((step) => (
              <StaggerItem key={step.step}>
                <div className="h-full rounded-2xl border border-[var(--color-border)] bg-white p-7 shadow-xs hover:border-[var(--color-plum-200)] transition-all">
                  <div className="w-14 h-14 rounded-2xl border-2 border-[var(--color-plum-200)] bg-[var(--color-plum-50)] flex items-center justify-center mb-6 shadow-2xs">
                    <span className="text-base font-bold text-[var(--color-accent)] font-mono">
                      {step.step}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-[var(--color-text-primary)] mb-2.5">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </div>
    </section>
  );
}

// ─── Section C: Compatibility Scoring ────────────────────────────────────────
const compatFactors = [
  { icon: Home, label: "Budget Range", weight: "25%", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { icon: MapPin, label: "Location Preferences", weight: "20%", color: "bg-sky-50 text-sky-700 border-sky-200" },
  { icon: UtensilsCrossed, label: "Food Habits", weight: "15%", color: "bg-amber-50 text-amber-700 border-amber-200" },
  { icon: Moon, label: "Sleep Schedule", weight: "10%", color: "bg-purple-50 text-purple-700 border-purple-200" },
  { icon: Star, label: "Cleanliness Level", weight: "10%", color: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { icon: Users, label: "Social Lifestyle", weight: "10%", color: "bg-rose-50 text-rose-700 border-rose-200" },
];

function CompatibilitySection() {
  return (
    <section id="compatibility" className="py-28 bg-white border-y border-[var(--color-border)] relative">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 items-center">
          {/* Left Column: Context & Factor Cards */}
          <div className="lg:col-span-6 space-y-6">
            <FadeIn delay={0.05} direction="up">
              <Badge variant="plum" className="mb-2">Compatibility Scoring</Badge>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-text-primary)] leading-tight mb-4">
                Matched on what actually matters.
              </h2>
              <p className="text-base sm:text-lg text-[var(--color-text-secondary)] leading-relaxed mb-6">
                LIVORA calculates real compatibility from your profile preferences — not just
                location and budget, but sleep schedules, food habits, social lifestyles, and more.
              </p>
            </FadeIn>

            {/* 6 Compatibility Factors Grid */}
            <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {compatFactors.map((factor) => (
                <StaggerItem key={factor.label}>
                  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 flex items-center justify-between hover:border-[var(--color-border-hover)] transition-all">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-[var(--color-plum-100)] flex items-center justify-center shrink-0 text-[var(--color-accent)]">
                        <factor.icon size={17} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[var(--color-text-primary)]">{factor.label}</p>
                        <p className="text-[11px] text-[var(--color-text-muted)]">Verified criteria</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold font-mono text-[var(--color-accent)] px-2 py-0.5 rounded-md bg-[var(--color-plum-50)] border border-[var(--color-plum-200)]">
                      {factor.weight}
                    </span>
                  </div>
                </StaggerItem>
              ))}
            </StaggerContainer>

            <FadeIn delay={0.3} direction="up">
              <div className="rounded-xl border border-dashed border-[var(--color-border)] p-4 bg-[var(--color-surface-secondary)]/30 mt-6">
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  <strong className="text-[var(--color-text-secondary)]">Important note:</strong> Compatibility scores are a guide to help you discover potentially compatible people.
                  We don&apos;t guarantee compatibility — getting to know someone is still up to you.
                </p>
              </div>
            </FadeIn>
          </div>

          {/* Right Column: Live Match Harmony Preview Card */}
          <div className="lg:col-span-6 flex justify-center">
            <FadeIn delay={0.2} direction="left" className="w-full">
              <MatchHarmonyPreview />
            </FadeIn>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Section D: Safety ───────────────────────────────────────────────────────
const safetyPoints = [
  {
    icon: ShieldCheck,
    title: "Verified Accounts",
    description: "All users go through email verification. Suspicious accounts are reviewed and removed.",
  },
  {
    icon: CheckCircle2,
    title: "Moderated Listings",
    description: "Listings are subject to review. Report any concern directly from the listing page.",
  },
  {
    icon: Users,
    title: "Mutual Consent Matching",
    description: "Contact is only enabled after both parties express interest — no cold messages from strangers.",
  },
];

function SafetySection() {
  return (
    <section id="safety" className="py-28 bg-[var(--color-background)]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-18">
          <Badge variant="plum" className="mb-4">Trust &amp; Privacy</Badge>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-text-primary)] mb-4">
            Your safety is built in.
          </h2>
          <p className="text-[var(--color-text-secondary)] text-base sm:text-lg leading-relaxed">
            LIVORA is designed with privacy and safety as core principles, not afterthoughts.
          </p>
        </div>

        <StaggerContainer className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {safetyPoints.map((point) => (
            <StaggerItem key={point.title}>
              <HoverLiftCard className="h-full">
                <div className="h-full p-8 rounded-2xl border border-[var(--color-border)] bg-white shadow-xs hover:border-[var(--color-border-hover)] hover:shadow-md transition-all flex flex-col">
                  <div className="w-12 h-12 rounded-xl bg-[var(--color-plum-100)] text-[var(--color-accent)] flex items-center justify-center mb-6 ring-1 ring-[var(--color-plum-200)]">
                    <point.icon size={22} />
                  </div>
                  <h3 className="text-lg font-bold text-[var(--color-text-primary)] mb-2.5">
                    {point.title}
                  </h3>
                  <p className="text-sm text-[var(--color-text-muted)] leading-relaxed flex-1">
                    {point.description}
                  </p>
                </div>
              </HoverLiftCard>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </div>
    </section>
  );
}

// ─── Section E: Final CTA ────────────────────────────────────────────────────
function CTASection() {
  return (
    <section className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="relative rounded-3xl bg-[var(--color-text-primary)] text-white px-8 py-16 sm:px-14 sm:py-20 overflow-hidden shadow-2xl border border-stone-800 text-center">
          {/* Subtle warm plum ambient glow */}
          <div
            className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-96 w-96 rounded-full opacity-35 blur-3xl"
            style={{ background: "radial-gradient(circle, var(--color-accent) 0%, transparent 70%)" }}
          />

          <div className="relative z-10 max-w-3xl mx-auto">
            <FadeIn delay={0.05} direction="up">
              <Badge variant="outline" className="mb-6 text-stone-200 border-stone-700 bg-stone-900/60 backdrop-blur-xs">
                <Sparkles size={12} className="mr-1 text-[var(--color-plum-300)]" />
                Join the LIVORA Community
              </Badge>
            </FadeIn>

            <FadeIn delay={0.15} direction="up">
              <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-white mb-6 leading-tight">
                Ready to find your place?
              </h2>
            </FadeIn>

            <FadeIn delay={0.25} direction="up">
              <p className="text-stone-300 text-base sm:text-xl max-w-xl mx-auto mb-10 leading-relaxed font-normal">
                Join LIVORA and start your search for the right roommate and the right home.
              </p>
            </FadeIn>

            <FadeIn delay={0.35} direction="up">
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                <Link href="/auth/signup" className="w-full sm:w-auto">
                  <Button
                    size="xl"
                    className="gap-2 bg-white text-[var(--color-text-primary)] hover:bg-stone-100 hover:text-[var(--color-text-primary)] shadow-lg shadow-black/20 w-full sm:w-auto font-semibold"
                  >
                    Get Started Free
                    <ArrowRight size={18} />
                  </Button>
                </Link>
                <Link href="/listings" className="w-full sm:w-auto">
                  <Button
                    size="xl"
                    variant="ghost"
                    className="text-stone-200 hover:text-white hover:bg-white/10 border border-stone-700 w-full sm:w-auto font-semibold"
                  >
                    Browse Listings
                  </Button>
                </Link>
              </div>
            </FadeIn>

            <FadeIn delay={0.45} direction="up">
              <p className="mt-8 text-xs text-stone-400">
                Takes under 2 minutes • Verified roommate matching • Free to get started
              </p>
            </FadeIn>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Main Landing Page ────────────────────────────────────────────────────────
export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-background)]">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <IntentSection />
        <HowItWorks />
        <CompatibilitySection />
        <SafetySection />
        <CTASection />
      </main>
      <Footer />
    </div>
  );
}
