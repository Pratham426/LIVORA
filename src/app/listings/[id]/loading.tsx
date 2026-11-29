import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Skeleton } from "@/components/ui/skeleton";

export default function ListingDetailLoading() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-[380px] w-full rounded-[16px]" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <Skeleton className="h-52 w-full rounded-[16px]" />
              <Skeleton className="h-36 w-full rounded-[16px]" />
            </div>
            <Skeleton className="h-72 w-full rounded-[16px]" />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
