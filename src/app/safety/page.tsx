import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, Eye, AlertTriangle, Ban, Flag } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Community & Safety Guidelines",
  description:
    "Best practices for safe roommate discovery, property visits, scam prevention, blocking, and reporting on LIVORA.",
};

export default function SafetyPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-3xl mx-auto px-6 py-12 space-y-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent)] mb-2">
              Support &amp; Trust
            </p>
            <h1 className="text-3xl font-bold text-[var(--color-text-primary)]">
              Community &amp; Safety Guidelines
            </h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-2">
              Practical standards to keep roommate discovery and room sharing respectful and safe.
            </p>
          </div>

          <section className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 sm:p-8 space-y-6 text-sm text-[var(--color-text-secondary)] leading-relaxed">
            <div className="flex items-start gap-3">
              <ShieldCheck size={18} className="text-[var(--color-accent)] mt-0.5 shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-1">
                  1. Be Honest &amp; Respectful
                </h2>
                <p>
                  Represent your room, rent, deposit, house rules, and lifestyle preferences
                  accurately. Harassment, discrimination, hate speech, and deceptive listings are
                  not permitted on LIVORA.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <AlertTriangle size={18} className="text-amber-600 mt-0.5 shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-1">
                  2. Protect Yourself Against Rental Scams
                </h2>
                <ul className="list-disc pl-5 space-y-1.5 mt-1">
                  <li>Never transfer rent, booking tokens, or security deposits before inspecting the property in person.</li>
                  <li>Verify ownership or lease-sharing authorization and review a written roommate or rental agreement before paying.</li>
                  <li>Do not share government ID photos, bank OTPs, or financial passwords through chat or listing photos.</li>
                </ul>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Eye size={18} className="text-[var(--color-accent)] mt-0.5 shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-1">
                  3. Safe First Meetings &amp; Flat Visits
                </h2>
                <ul className="list-disc pl-5 space-y-1.5 mt-1">
                  <li>Meet in a public cafe or busy neighborhood first, or visit properties during daylight hours.</li>
                  <li>Let a friend or family member know the time and location of any visit.</li>
                  <li>Keep conversations inside LIVORA chat until you are comfortable sharing personal phone numbers.</li>
                </ul>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Ban size={18} className="text-[var(--color-text-primary)] mt-0.5 shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-1">
                  4. Blocking &amp; Reporting Tools
                </h2>
                <p>
                  You can block a user directly from Discover or a conversation thread to stop future
                  swipes, match creation, and messaging, and unblock them later in{" "}
                  <Link href="/profile" className="text-[var(--color-accent)] hover:underline">
                    Profile &amp; Safety
                  </Link>
                  . To flag suspicious listings, profiles, or messages for moderation, submit a report
                  on the{" "}
                  <Link href="/report" className="text-[var(--color-accent)] hover:underline">
                    Report page
                  </Link>
                  .
                </p>
              </div>
            </div>
          </section>

          <div className="rounded-[14px] border border-[var(--color-border)] bg-white p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <Flag size={18} className="text-[var(--color-accent)] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                  Spotted something suspicious?
                </p>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Flag misleading listings, impersonation, or abusive behavior right away.
                </p>
              </div>
            </div>
            <div className="flex gap-2.5 shrink-0">
              <Link href="/report">
                <Button size="sm">Report an Issue</Button>
              </Link>
              <Link href="/terms">
                <Button variant="outline" size="sm">Terms</Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
