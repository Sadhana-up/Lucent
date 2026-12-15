"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application route error", error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16" style={{ background: "#FAF6F0" }}>
      <div className="max-w-md w-full text-center rounded-3xl bg-white p-10" style={{ border: "1px solid #EAE2D9" }}>
        <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center" style={{ background: "rgba(181,74,74,0.08)" }}>
          <span aria-hidden="true" className="text-2xl">!</span>
        </div>
        <h1 className="text-2xl font-serif font-bold mb-2" style={{ color: "#1A1D21" }}>
          Something went wrong
        </h1>
        <p className="text-sm mb-6" style={{ color: "#5A5F6B" }}>
          We couldn&apos;t load this page. Please try again, or return to the shop.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={reset}
            className="px-5 py-2.5 rounded-xl text-white text-sm font-semibold"
            style={{ background: "#2D5A3D" }}
          >
            Try again
          </button>
          <Link
            href="/shop"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold border"
            style={{ color: "#2D5A3D", borderColor: "#EAE2D9" }}
          >
            Back to shop
          </Link>
        </div>
      </div>
    </div>
  );
}
