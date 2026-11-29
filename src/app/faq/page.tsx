import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Frequently asked questions about using LIVORA to find rooms and compatible flatmates.",
};

const FAQS = [
  {
    q: "How do I sign up and verify my email?",
    a: "Create an account on the Sign Up page and open the verification link sent to your email in the same browser. If the link expires, you can request a fresh verification email from the signup or login page.",
  },
  {
    q: "Can I browse rooms before creating an account?",
    a: "Yes. Active room listings on Browse Listings (/listings) and individual listing detail pages (/listings/[id]) are publicly readable. You need an account to save rooms, post listings, edit your profile, or match and message.",
  },
  {
    q: "What photos can I upload for a listing or profile avatar?",
    a: "Both buckets accept JPEG, PNG, and WebP images. Listing creation supports up to 8 photos (max 5 MB per photo). Profile avatars support a single photo up to 2 MB.",
  },
  {
    q: "Are my roommate lifestyle preferences and exact address public?",
    a: "Exact street addresses are not collected or exposed on public listing cards; only city/locality and area appear publicly. Personal roommate preferences are intended solely for compatibility matching.",
  },
  {
    q: "How do Saved Rooms work?",
    a: "Signed-in users can click the heart icon on any listing card or the Save button on a listing detail page to bookmark rooms to their private Saved Rooms list (/saved).",
  },
  {
    q: "How do I report a suspicious listing or user?",
    a: "Signed-in users can submit a safety report on the Report page (/report) specifying whether the issue concerns a listing, user, or message.",
  },
];

export default function FaqPage() {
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
              Frequently Asked Questions
            </h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-2">
              Answers based on how LIVORA works today.
            </p>
          </div>

          <div className="space-y-4">
            {FAQS.map((item) => (
              <div
                key={item.q}
                className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 space-y-2"
              >
                <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
                  {item.q}
                </h2>
                <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                  {item.a}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-[14px] border border-[var(--color-border)] bg-white p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                Need to flag a listing or safety concern?
              </p>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Use the safety report form or check the Contact page for owner support details.
              </p>
            </div>
            <div className="flex gap-3 shrink-0">
              <Link href="/report" className="text-sm font-medium text-[var(--color-accent)] hover:underline">
                Report an Issue
              </Link>
              <Link href="/contact" className="text-sm font-medium text-[var(--color-text-secondary)] hover:underline">
                Contact
              </Link>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
