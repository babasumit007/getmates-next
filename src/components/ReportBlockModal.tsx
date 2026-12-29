"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Ban, Flag } from "lucide-react";
import { reportReasons, reportSchema } from "@/lib/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ButtonSpinner } from "@/components/AppLoader";
import { MODAL_VARIANT_STYLES, ModalShell } from "@/components/ConfirmModal";
import { useToast } from "@/components/ToastProvider";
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
  const toast = useToast();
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
      toast.success("Report submitted. Our team will review it.");
      reset();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not submit report.";
      setStatusMessage(msg);
      toast.error(msg);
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
        toast.success("User unblocked.");
      } else {
        const { error } = await supabase.from("blocks").insert({ blocked_user_id: targetId });
        if (error) throw error;
        setBlocked(true);
        setStatusMessage("User blocked. You will no longer see their activities or messages.");
        toast.success("User blocked.");
      }
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not update block status.";
      setStatusMessage(msg);
      toast.error(msg);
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

      <ModalShell
        open={open}
        title={
          tab === "report"
            ? `Report ${targetLabel}`
            : blocked
              ? `Unblock ${targetLabel}?`
              : `Block ${targetLabel}?`
        }
        description={
          tab === "report"
            ? "Help keep GetMates safe and respectful."
            : "Blocked members cannot view your activities or send messages you see."
        }
        variant={tab === "report" ? "warning" : blocked ? "default" : "danger"}
        icon={
          tab === "report" ? (
            <Flag className="size-6 stroke-[2.2]" />
          ) : (
            <Ban className="size-6 stroke-[2.2]" />
          )
        }
        busy={busy}
        onClose={() => setOpen(false)}
      >
        {statusMessage && (
          <p role="status" className="mb-4 rounded-2xl bg-[#f7f6fb] px-3.5 py-2.5 text-xs font-medium text-[#302d43]">
            {statusMessage}
          </p>
        )}

        {tab === "report" ? (
          <form onSubmit={handleSubmit(submitReport)} noValidate className="space-y-4">
            <label className="block text-sm font-semibold text-[#302d43]">
              Reason
              <select
                {...register("reason")}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15"
              >
                {reportReasons.map((reason) => (
                  <option key={reason.value} value={reason.value}>
                    {reason.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold text-[#302d43]">
              Details (optional)
              <textarea
                {...register("details")}
                rows={3}
                maxLength={1000}
                placeholder="Share anything helpful for review..."
                className="mt-1.5 w-full resize-y rounded-xl border border-[#e5e2ed] bg-white px-3 py-2 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15"
              />
              {errors.details && (
                <span role="alert" className="mt-1 block text-xs text-red-600">
                  {errors.details.message}
                </span>
              )}
            </label>
            <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setOpen(false)}
                className="order-2 h-11 w-full rounded-2xl border-[#e5e2ed] bg-[#f7f6fb] text-sm font-bold text-[#302d43] hover:bg-[#ece9f4] sm:order-1"
              >
                Close
              </Button>
              <Button
                type="submit"
                disabled={busy}
                className={`order-1 h-11 w-full rounded-2xl text-sm font-bold sm:order-2 ${MODAL_VARIANT_STYLES.warning.button}`}
              >
                {busy && <ButtonSpinner className="size-4" />}
                {busy ? "Submitting..." : "Submit report"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setOpen(false)}
              className="order-2 h-11 w-full rounded-2xl border-[#e5e2ed] bg-[#f7f6fb] text-sm font-bold text-[#302d43] hover:bg-[#ece9f4] sm:order-1"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={busy}
              onClick={() => void toggleBlock()}
              className={`order-1 h-11 w-full rounded-2xl text-sm font-bold sm:order-2 ${
                blocked
                  ? MODAL_VARIANT_STYLES.default.button
                  : MODAL_VARIANT_STYLES.danger.button
              }`}
            >
              {busy && <ButtonSpinner className="size-4" />}
              {busy ? "Updating..." : blocked ? "Unblock user" : "Confirm block"}
            </Button>
          </div>
        )}
      </ModalShell>
    </>
  );
}
