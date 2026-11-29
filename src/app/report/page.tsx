import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { ReportForm } from "@/components/support/report-form";

import Link from "next/link";

export const metadata: Metadata = {
  title: "Report an Issue",
  description: "Report a suspicious listing, profile, or message on LIVORA.",
};

interface PageProps {
  searchParams: Promise<{ listingId?: string; type?: string; id?: string }>;
}

export default async function ReportPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const normalizedType =
    params.type === "user" || params.type === "message" || params.type === "listing"
      ? params.type
      : undefined;

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-2xl mx-auto px-6 py-12 space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent)] mb-2">
              Support &amp; Trust
            </p>
            <h1 className="text-3xl font-bold text-[var(--color-text-primary)]">
              Report an Issue
            </h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-2">
              Flag misleading listings, inappropriate messages, or safety concerns. Review our{" "}
              <Link href="/safety" className="text-[var(--color-accent)] hover:underline">
                Safety Guidelines
              </Link>{" "}
              for immediate precautions.
            </p>
          </div>

          <ReportForm
            isAuthenticated={Boolean(user)}
            initialListingId={params.listingId ?? ""}
            initialType={normalizedType}
            initialTargetId={params.id ?? ""}
          />
        </div>
      </main>
      <Footer />
    </>
  );
}
