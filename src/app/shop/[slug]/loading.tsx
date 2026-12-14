import { StoreNavbar } from "@/components/store-navbar";
import { StoreFooter } from "@/components/store-footer";
import { Skeleton } from "@/components/ui/states";

export default function ProductDetailLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreNavbar />
      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="mb-6 h-4 w-56 rounded-full" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6 space-y-3">
            <Skeleton className="aspect-square sm:aspect-[4/5] w-full rounded-2xl" />
            <div className="flex gap-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="size-16 rounded-xl" />
              ))}
            </div>
          </div>
          <div className="lg:col-span-6 space-y-5">
            <Skeleton className="h-6 w-40 rounded-full" />
            <Skeleton className="h-10 w-3/4 rounded-xl" />
            <Skeleton className="h-5 w-44 rounded-full" />
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}
