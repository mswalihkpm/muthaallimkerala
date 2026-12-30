import { BrandHeader } from "@/components/BrandHeader";
import { VerificationSkeleton } from "@/components/VerificationSkeleton";

export default function QrVerificationLoading() {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <BrandHeader compact />
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-10">
        <VerificationSkeleton />
      </main>
    </div>
  );
}
