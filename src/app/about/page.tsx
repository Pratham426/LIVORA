import type { Metadata } from "next";
import Link from "next/link";
import { Users, Home, Sparkles, ShieldCheck, ArrowRight } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "About LIVORA",
  description:
    "Learn how LIVORA connects compatible roommates and verified room listings across India through transparent compatibility scoring and privacy-first design.",
};

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-4xl mx-auto px-6 py-12 space-y-10">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent)]">
              About Us
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-[var(--color-text-primary)] tracking-tight">
              Shared living starts with compatibility, not guesswork.
            </h1>
            <p className="text-base text-[var(--color-text-secondary)] leading-relaxed max-w-2xl">
              LIVORA is built to help renters and flat-owners find people they genuinely enjoy
              sharing a home with — combining structured room listings with transparent lifestyle
              compatibility matching.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                icon: Home,
                title: "List & Discover Rooms",
                body: "Post rooms with rent, deposit, availability, furnishing, and up to 8 photos — or browse active rooms publicly with real filters.",
              },
              {
                icon: Sparkles,
                title: "Compatibility Scoring",
                body: "Matches are scored across budget, preferred locations, food habits, smoking preferences, move-in timing, and daily lifestyle.",
              },
              {
                icon: ShieldCheck,
                title: "Privacy-First Connections",
                body: "Private preferences stay protected behind server-side scoring and Row Level Security. Direct chat opens only after mutual interest.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-[var(--color-plum-100)] text-[var(--color-accent)] flex items-center justify-center">
                  <item.icon size={18} />
                </div>
                <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
                  {item.title}
                </h2>
                <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                  {item.body}
                </p>
              </div>
            ))}
          </div>

          <section className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2 text-[var(--color-accent)]">
              <Users size={18} />
              <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
                Built for Three Real Situations
              </h2>
            </div>
            <ul className="space-y-2.5 text-sm text-[var(--color-text-secondary)] leading-relaxed list-disc pl-5">
              <li>
                <strong>Have a room:</strong> Publish your flat details and compare incoming
                roommates by lifestyle fit.
              </li>
              <li>
                <strong>Need a room:</strong> Search active rooms by locality, budget, furnishing,
                and room type, and bookmark favorites to your Saved Rooms list.
              </li>
              <li>
                <strong>Find a flatmate first:</strong> Discover compatible co-renters before you
                commit to a flat together.
              </li>
            </ul>
          </section>

          <div className="rounded-[16px] border border-[var(--color-plum-200)] bg-[var(--color-plum-50)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
                Explore LIVORA today
              </h2>
              <p className="text-sm text-[var(--color-text-secondary)] mt-1">
                Browse active listings or read our safety guidelines before meeting roommates.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link href="/listings">
                <Button size="sm" className="gap-1.5">
                  Browse Listings <ArrowRight size={14} />
                </Button>
              </Link>
              <Link href="/safety">
                <Button variant="outline" size="sm">
                  Safety Guidelines
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
