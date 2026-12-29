"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Ban, Flag, X } from "lucide-react";
import { reportReasons, reportSchema } from "@/lib/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import type { z } from "zod";

type Values = z.infer<typeof reportSchema>;

export default function ReportBlockModal({
  targetType,
  targetId,
  targetLabel,
  allowBlock = false,
  alreadyBlocked = false,
}: {
  targetType: "user" | "group" | "activity";
  targetId: string;
  targetLabel: string;
  allowBlock?: boolean;
  alreadyBlocked?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"report" | "block">("report");
  const [statusMessage, setStatusMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(alreadyBlocked);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(reportSchema),
    defaultValues: { reason: "SPAM", details: "" },
  });

  async function submitReport(values: Values) {
    setBusy(true);
    setStatusMessage("");
    try {
      const { error } = await createSupabaseBrowserClient().from("reports").insert({
        target_type: targetType,
        target_id: targetId,
        reason: values.reason,
        details: values.details || null,
      });
      if (error) throw error;
      setStatusMessage("Report submitted. Our team will review it.");
      reset();
    } catch (caught) {
      setStatusMessage(caught instanceof Error ? caught.message : "Could not submit report.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleBlock() {
    setBusy(true);
    setStatusMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      if (blocked) {
        const { error } = await supabase.from("blocks").delete().eq("blocked_user_id", targetId);
        if (error) throw error;
        setBlocked(false);
        setStatusMessage("User unblocked.");
      } else {
        const { error } = await supabase.from("blocks").insert({ blocked_user_id: targetId });
        if (error) throw error;
        setBlocked(true);
        setStatusMessage("User blocked. You will no longer see their activities or messages.");
      }
      router.refresh();
    } catch (caught) {
      setStatusMessage(caught instanceof Error ? caught.message : "Could not update block status.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setTab("report");
            setStatusMessage("");
            setOpen(true);
          }}
          className="rounded-lg text-[#6b6880]"
        >
          <Flag aria-hidden="true" className="size-3.5" />
          Report
        </Button>
        {allowBlock && targetType === "user" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setTab("block");
              setStatusMessage("");
              setOpen(true);
            }}
            className={`rounded-lg ${blocked ? "border-amber-300 text-amber-800" : "text-red-600"}`}
          >
            <Ban aria-hidden="true" className="size-3.5" />
            {blocked ? "Blocked" : "Block"}
          </Button>
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tab === "report" ? `Report ${targetLabel}` : `Block ${targetLabel}`}
          className="fixed inset-0 z-50 grid place-items-center bg-[#17152b]/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 text-[#17152b] shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold">
                  {tab === "report" ? `Report ${targetLabel}` : blocked ? `Unblock ${targetLabel}` : `Block ${targetLabel}`}
                </h2>
                <p className="mt-1 text-xs text-[#6b6880]">
                  {tab === "report"
                    ? "Help keep GetMates safe and respectful."
                    : "Blocked members cannot view your activities or send messages you see."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-[#6b6880] hover:bg-[#f7f6fb]"
              >
                <X className="size-4" />
              </button>
            </div>

            {statusMessage && (
              <p role="status" className="mt-4 rounded-xl bg-[#f7f6fb] px-3 py-2 text-xs font-medium text-[#302d43]">
                {statusMessage}
              </p>
            )}

            {tab === "report" ? (
              <form onSubmit={handleSubmit(submitReport)} noValidate className="mt-4 space-y-4">
                <label className="block text-sm font-semibold">
                  Reason
                  <select
                    {...register("reason")}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-[#7c3aed]/15"
                  >
                    {reportReasons.map((reason) => (
                      <option key={reason.value} value={reason.value}>
                        {reason.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-semibold">
                  Details (optional)
                  <textarea
                    {...register("details")}
                    rows={3}
                    maxLength={1000}
                    placeholder="Share anything helpful for review..."
                    className="mt-1.5 w-full resize-y rounded-xl border border-[#e5e2ed] bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#7c3aed]/15"
                  />
                  {errors.details && (
                    <span role="alert" className="mt-1 block text-xs text-red-600">
                      {errors.details.message}
                    </span>
                  )}
                </label>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Close
                  </Button>
                  <Button type="submit" disabled={busy} className="bg-[#7c3aed] text-white hover:bg-[#6d28d9]">
                    {busy ? "Submitting..." : "Submit report"}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="mt-5 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={busy}
                  variant={blocked ? "outline" : "destructive"}
                  onClick={() => void toggleBlock()}
                >
                  {busy ? "Updating..." : blocked ? "Unblock user" : "Confirm block"}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
