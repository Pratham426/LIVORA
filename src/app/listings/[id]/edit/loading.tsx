import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Skeleton } from "@/components/ui/skeleton";

export default function EditListingLoading() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-2xl mx-auto px-4 py-10 space-y-6">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-24 w-full rounded-[14px]" />
          <Skeleton className="h-64 w-full rounded-[14px]" />
          <Skeleton className="h-40 w-full rounded-[14px]" />
          <Skeleton className="h-44 w-full rounded-[14px]" />
        </div>
      </main>
      <Footer />
    </>
  );
}
