import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert, HelpCircle, Mail } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Contact Support",
  description: "Support channels and safety reporting for LIVORA.",
};

export default function ContactPage() {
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
              Contact Support
            </h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-2">
              How to get help or report a safety concern on LIVORA.
            </p>
          </div>

          <div className="rounded-[12px] border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 leading-relaxed">
            <strong>Owner Configuration Required:</strong> Official support email address,
            grievance officer details, and response SLA hours have not been configured yet and
            must be added by the project owner before public launch.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-plum-100)] text-[var(--color-accent)] flex items-center justify-center">
                <ShieldAlert size={18} />
              </div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
                Report a Listing or User
              </h2>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                Signed-in users can submit safety or content reports directly inside LIVORA for
                review.
              </p>
              <Link href="/report" className="inline-block pt-1">
                <Button size="sm">Open Report Form</Button>
              </Link>
            </div>

            <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] flex items-center justify-center">
                <HelpCircle size={18} />
              </div>
              <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
                Common Questions
              </h2>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                Find answers about account verification, photo limits, privacy, and saved rooms.
              </p>
              <Link href="/faq" className="inline-block pt-1">
                <Button variant="outline" size="sm">
                  View FAQ
                </Button>
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-[16px] border border-[var(--color-border)] p-6 flex items-start gap-3">
            <Mail size={18} className="text-[var(--color-text-muted)] mt-0.5 shrink-0" />
            <div className="text-sm text-[var(--color-text-secondary)]">
              <p className="font-semibold text-[var(--color-text-primary)]">Direct Email Channel</p>
              <p className="text-xs text-[var(--color-text-muted)] mt-1">
                Support email pending owner setup. Do not send passwords or verification links to
                anyone claiming to represent support.
              </p>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
