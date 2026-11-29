import Link from "next/link";
import { MapPin } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";

export default function ListingNotFound() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16 flex items-center">
        <div className="max-w-md mx-auto px-6 py-16 text-center">
          <div className="w-14 h-14 rounded-full bg-[var(--color-plum-100)] flex items-center justify-center mx-auto mb-5">
            <MapPin size={24} className="text-[var(--color-accent)]" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Listing not found</h1>
          <p className="text-sm text-[var(--color-text-muted)] mb-6">
            This room listing may have been removed, paused, or does not exist.
          </p>
          <Link href="/listings">
            <Button>Browse Available Listings</Button>
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
