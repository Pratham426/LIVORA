import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description: "How LIVORA uses strictly necessary session cookies for authentication and security.",
};

export default function CookiesPage() {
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
              Cookie Policy
            </h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-2">
              Summary of cookies used by the LIVORA web application.
            </p>
          </div>

          <section className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 sm:p-8 space-y-6 text-sm text-[var(--color-text-secondary)] leading-relaxed">
            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-2">
                1. Strictly Necessary Authentication Cookies
              </h2>
              <p>
                LIVORA uses first-party HTTP cookies managed via <code>@supabase/ssr</code> to keep
                you signed in securely, verify PKCE authentication callbacks, and protect routes
                such as <code>/dashboard</code>, <code>/profile</code>, <code>/my-listings</code>,{" "}
                <code>/saved</code>, <code>/discover</code>, <code>/matches</code>, and{" "}
                <code>/messages</code>.
              </p>
            </div>

            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-2">
                2. Analytics &amp; Advertising Cookies
              </h2>
              <p>
                LIVORA does not currently include third-party advertising trackers or analytics SDKs.
                If optional analytics or marketing cookies are added in the future, this policy and
                appropriate consent controls will be updated before activation.
              </p>
            </div>

            <div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)] mb-2">
                3. Managing Cookies
              </h2>
              <p>
                You can clear or block cookies in your browser settings at any time; however,
                disabling strictly necessary authentication cookies will prevent signing in to
                protected LIVORA features. Read more in our{" "}
                <Link href="/privacy" className="text-[var(--color-accent)] hover:underline">
                  Privacy Policy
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
