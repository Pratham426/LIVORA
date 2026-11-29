import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms governing the use of LIVORA for roommate discovery and room listings.",
};

export default function TermsPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-3xl mx-auto px-6 py-12 space-y-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent)] mb-2">
              Legal &amp; Privacy
            </p>
            <h1 className="text-3xl font-bold text-[var(--color-text-primary)]">
              Terms of Service
            </h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-2">
              Rules and expectations for using the LIVORA platform.
            </p>
          </div>

          <div className="rounded-[12px] border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 leading-relaxed">
            <strong>Owner &amp; Legal Review Notice:</strong> Operating legal entity details,
            governing law / jurisdiction, and formal dispute resolution terms require owner input
            and legal review before public launch.
          </div>

          <section className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 sm:p-8 space-y-6 text-sm text-[var(--color-text-secondary)] leading-relaxed">
            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-2">
                1. Platform Role
              </h2>
              <p>
                LIVORA is an informational discovery platform that helps users list rooms and connect
                with potential roommates. LIVORA is not a real estate broker, landlord, property
                manager, or party to any lease or roommate agreement between users.
              </p>
            </div>

            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-2">
                2. Eligibility &amp; Accounts
              </h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>You must be at least 18 years old to register and use LIVORA.</li>
                <li>
                  You are responsible for providing accurate account information and safeguarding your
                  login credentials.
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-2">
                3. Listings &amp; User Content
              </h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  Only post rooms or flats that you are authorized to share, with accurate rent,
                  deposit, availability, and photos.
                </li>
                <li>
                  Do not upload illegal, fraudulent, misleading, infringing, harassing, or abusive
                  content, or images containing sensitive personal identity documents.
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-2">
                4. Safety &amp; Moderation
              </h2>
              <p>
                Users should exercise independent judgment when meeting prospective roommates,
                inspecting properties, and signing rental agreements. You can flag suspicious
                listings, users, or messages via the{" "}
                <Link href="/report" className="text-[var(--color-accent)] hover:underline">
                  Report page
                </Link>
                .
              </p>
            </div>

            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-2">
                5. Service Availability
              </h2>
              <p>
                During beta and pre-release testing, features may change, pause, or require updates.
                See our{" "}
                <Link href="/privacy" className="text-[var(--color-accent)] hover:underline">
                  Privacy Policy
                </Link>{" "}
                for how data is handled.
              </p>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
