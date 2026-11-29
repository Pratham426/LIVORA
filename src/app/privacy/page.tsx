import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How LIVORA collects, uses, and protects your account, profile, listing, and preference data.",
};

export default function PrivacyPage() {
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
              Privacy Policy
            </h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-2">
              This policy describes how the LIVORA application currently handles account and platform data.
            </p>
          </div>

          <div className="rounded-[12px] border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 leading-relaxed">
            <strong>Owner &amp; Legal Review Notice:</strong> Legal entity name, registered business
            address, and designated privacy/grievance contact details must be filled in and reviewed
            by qualified legal counsel before public commercial launch.
          </div>

          <section className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 sm:p-8 space-y-6 text-sm text-[var(--color-text-secondary)] leading-relaxed">
            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-2">
                1. Information We Collect
              </h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong>Account details:</strong> Email address and authentication credentials managed
                  through Supabase Auth when you register or sign in.
                </li>
                <li>
                  <strong>Profile information:</strong> Full name, optional age, occupation, bio,
                  roommate intent, and optional profile avatar uploaded to the <code>avatars</code>{" "}
                  storage bucket.
                </li>
                <li>
                  <strong>Roommate preferences:</strong> Budget range, preferred locations, move-in
                  date, food, smoking, sleep schedule, cleanliness, social lifestyle, pet preferences,
                  and work-from-home status entered during onboarding.
                </li>
                <li>
                  <strong>Listings &amp; media:</strong> Room details (rent, deposit, location/area,
                  amenities, availability) and photos uploaded to the <code>listing-photos</code>{" "}
                  storage bucket.
                </li>
                <li>
                  <strong>Platform activity:</strong> Saved listings, discovery swipes, mutual matches,
                  conversation messages, notifications, and safety reports you submit.
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-2">
                2. How Information Is Used &amp; Shared
              </h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  Active listings and active host profile summaries (name, avatar, occupation, bio)
                  are publicly visible on listing pages to help people browse rooms.
                </li>
                <li>
                  Your account email address and authentication tokens are never published on public
                  listing cards or discovery profiles.
                </li>
                <li>
                  Uploaded avatar images and listing photos are stored in public media buckets so they
                  can render in the application. Do not upload sensitive documents as photos.
                </li>
                <li>
                  Exact street addresses and direct messaging are intended only for authenticated
                  conversations after a mutual match.
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-2">
                3. Storage, Infrastructure &amp; Security
              </h2>
              <p>
                LIVORA uses Supabase (PostgreSQL database, Supabase Auth, and Supabase Storage) to
                authenticate users and store application records. Access to tables and user-owned
                media folders is governed by PostgreSQL Row Level Security (RLS) and authentication
                session cookies.
              </p>
            </div>

            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-2">
                4. Your Choices
              </h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  You can update or remove your profile bio, occupation, and avatar anytime on your{" "}
                  <Link href="/profile" className="text-[var(--color-accent)] hover:underline">
                    Profile page
                  </Link>
                  .
                </li>
                <li>
                  You can pause, edit, or delete your room listings on{" "}
                  <Link href="/my-listings" className="text-[var(--color-accent)] hover:underline">
                    My Listings
                  </Link>
                  .
                </li>
                <li>
                  Account-level deletion and formal privacy requests will be handled via the contact
                  channel once published by the platform owner on the{" "}
                  <Link href="/contact" className="text-[var(--color-accent)] hover:underline">
                    Contact page
                  </Link>
                  .
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-2">
                5. Related Policies
              </h2>
              <p>
                Please also review our{" "}
                <Link href="/terms" className="text-[var(--color-accent)] hover:underline">
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link href="/cookies" className="text-[var(--color-accent)] hover:underline">
                  Cookie Policy
                </Link>
                .
              </p>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
