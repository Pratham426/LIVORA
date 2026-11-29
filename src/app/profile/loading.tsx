import { Navbar } from "@/components/layout/navbar";
import { Skeleton } from "@/components/ui/skeleton";

export default function ProfileLoading() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        <div className="max-w-2xl mx-auto px-6 py-12">
          <Skeleton className="h-8 w-32 mb-8" />
          <div className="rounded-[16px] border border-[var(--color-border)] bg-white p-8 space-y-6">
            {/* Avatar skeleton */}
            <div className="flex items-center gap-6">
              <Skeleton className="w-20 h-20 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-9 w-32" />
                <Skeleton className="h-4 w-48" />
              </div>
            </div>
            <Skeleton className="h-px w-full" />
            {/* Fields skeleton */}
            {[1, 2, 3].map((i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
            <Skeleton className="h-10 w-28" />
          </div>
        </div>
      </main>
    </>
  );
}
