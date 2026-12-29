"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import AppLoader from "@/components/AppLoader";

type BlockingLoaderProps = {
  open: boolean;
  label?: string;
};

export default function BlockingLoader({
  open,
  label = "Please wait...",
}: BlockingLoaderProps) {
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      aria-busy="true"
      className="loader-fade-in fixed inset-0 z-[120] flex touch-none select-none items-center justify-center bg-[#17152b]/45 p-4 backdrop-blur-sm"
    >
      <div className="flex min-w-[200px] flex-col items-center rounded-3xl border border-white/60 bg-white/95 px-8 py-7 shadow-[0_24px_60px_-16px_rgba(23,21,43,0.45)] backdrop-blur-md">
        <AppLoader label={label} size="lg" className="py-0" />
      </div>
    </div>,
    document.body,
  );
}
