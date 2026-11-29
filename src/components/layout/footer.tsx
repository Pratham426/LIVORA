import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { ShieldCheck, Heart } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-[var(--color-text-primary)] text-white relative overflow-hidden border-t border-stone-800">
      {/* Subtle architectural ambient glow in footer */}
      <div
        className="pointer-events-none absolute -top-40 right-1/4 h-96 w-96 rounded-full opacity-20 blur-3xl"
        style={{ background: "radial-gradient(circle, var(--color-accent) 0%, transparent 70%)" }}
      />

      <div className="max-w-7xl mx-auto px-6 py-20 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
          {/* Brand Column */}
          <div className="md:col-span-1 space-y-4">
            <div className="flex items-center gap-2">
              <Logo size="sm" className="bg-white rounded-xl p-2 shadow-sm" />
            </div>
            <p className="text-sm font-medium text-stone-300 leading-relaxed">
              Find Your People. Find Your Place.
            </p>
            <p className="text-xs text-stone-400 leading-relaxed">
              LIVORA connects compatible roommates and available flats based on lifestyle, budget, and true compatibility.
            </p>
            <div className="pt-2 flex items-center gap-2 text-xs text-stone-400">
              <ShieldCheck size={15} className="text-[var(--color-plum-300)]" />
              <span>Verified Profiles & Moderated Listings</span>
            </div>
          </div>

          {/* Product Column */}
          <div>
            <h4 className="text-sm font-semibold tracking-wide text-white uppercase text-[11px] mb-5">Product</h4>
            <ul className="space-y-3">
              {[
                { href: "/listings", label: "Browse Listings" },
                { href: "/discover", label: "Find Roommates" },
                { href: "/listings/create", label: "List Your Room" },
                { href: "/about", label: "About LIVORA" },
                { href: "/#how-it-works", label: "How It Works" },
                { href: "/#compatibility", label: "Compatibility Scoring" },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-stone-400 hover:text-white transition-colors duration-150">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support Column */}
          <div>
            <h4 className="text-sm font-semibold tracking-wide text-white uppercase text-[11px] mb-5">Support & Trust</h4>
            <ul className="space-y-3">
              {[
                { href: "/safety", label: "Safety Guidelines" },
                { href: "/faq", label: "Frequently Asked Questions" },
                { href: "/contact", label: "Contact Support" },
                { href: "/report", label: "Report an Issue" },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-stone-400 hover:text-white transition-colors duration-150">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal Column */}
          <div>
            <h4 className="text-sm font-semibold tracking-wide text-white uppercase text-[11px] mb-5">Legal & Privacy</h4>
            <ul className="space-y-3">
              {[
                { href: "/privacy", label: "Privacy Policy" },
                { href: "/terms", label: "Terms of Service" },
                { href: "/cookies", label: "Cookie Policy" },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-stone-400 hover:text-white transition-colors duration-150">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Sub-footer bottom bar */}
        <div className="mt-16 pt-8 border-t border-stone-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-400">
          <p>© {new Date().getFullYear()} LIVORA. All rights reserved.</p>
          <p className="flex items-center gap-1.5 text-stone-400">
            <span>Built with care for harmonious shared living</span>
            <Heart size={13} className="text-rose-400 fill-rose-400" />
          </p>
        </div>
      </div>
    </footer>
  );
}
