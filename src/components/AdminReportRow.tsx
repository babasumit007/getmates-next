"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type ReportStatus = "pending" | "reviewed" | "resolved" | "dismissed";

export default function AdminReportRow({
  reportId,
  targetType,
  targetId,
  reason,
  details,
  status,
  reporterName,
  createdAt,
}: {
  reportId: string;
  targetType: "user" | "group" | "activity";
  targetId: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  reporterName: string;
  createdAt: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function updateStatus(nextStatus: ReportStatus) {
    setBusy(true);
    setError("");
    try {
      const { error: updateError } = await createSupabaseBrowserClient()
        .from("reports")
        .update({ status: nextStatus })
        .eq("id", reportId);
      if (updateError) throw updateError;
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update report.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rounded-2xl border border-[#ece9f4] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#f1edff] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#6d28d9]">
              {targetType}
            </span>
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
              {reason.replace(/_/g, " ")}
            </span>
            <span className="rounded-full bg-[#f7f6fb] px-2.5 py-0.5 text-[11px] font-bold capitalize text-[#6b6880]">
              {status}
            </span>
          </div>
          <p className="text-xs text-[#6b6880]">
            Target ID: <code className="text-[11px]">{targetId}</code> · Reported by {reporterName} ·{" "}
            {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(
              new Date(createdAt),
            )}
          </p>
          {details && <p className="mt-2 text-sm text-[#302d43]">{details}</p>}
          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {status !== "reviewed" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void updateStatus("reviewed")}
              className="h-8 rounded-lg text-xs"
            >
              Mark reviewed
            </Button>
          )}
          {status !== "resolved" && (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => void updateStatus("resolved")}
              className="h-8 rounded-lg bg-emerald-600 text-xs text-white hover:bg-emerald-700"
            >
              Resolve
            </Button>
          )}
          {status !== "dismissed" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void updateStatus("dismissed")}
              className="h-8 rounded-lg text-xs text-[#6b6880]"
            >
              Dismiss
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}
