"use client";

import { useEffect } from "react";

export default function ProductError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Product page failed to load.", error);
  }, [error]);

  return (
    <main className="mx-auto grid min-h-[50vh] max-w-xl place-content-center px-4 text-center">
      <p className="text-sm font-bold text-[#7c3aed]">We hit a snag</p>
      <h1 className="mt-2 text-2xl font-black">This page couldn’t load</h1>
      <p className="mt-2 text-sm text-[#6b6880]">
        Please try again. If the problem continues, come back in a little while.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mx-auto mt-5 rounded-xl bg-[#7c3aed] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#6d28d9]"
      >
        Try again
      </button>
    </main>
  );
}
