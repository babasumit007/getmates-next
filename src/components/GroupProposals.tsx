"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Sparkles, ThumbsUp, X } from "lucide-react";
import { ButtonSpinner } from "@/components/AppLoader";
import BlockingLoader from "@/components/BlockingLoader";
import DateTimeInput from "@/components/DateTimeInput";
import ConfirmModal from "@/components/ConfirmModal";
import { formatActivityDate } from "@/lib/dates";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ToastProvider";
import { activityCategories, proposalSchema } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { z } from "zod";

type FormValues = z.input<typeof proposalSchema>;

export type GroupProposalView = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  starts_at: string;
  timezone: string;
  location_name: string | null;
  city: string | null;
  min_participants: number;
  status: "open" | "approved" | "rejected" | "expired";
  activity_id: string | null;
  interestCount: number;
  userInterested: boolean;
};

export default function GroupProposals({
  groupId,
  proposals,
  isAdmin,
  categories = [...activityCategories],
}: {
  groupId: string;
  proposals: GroupProposalView[];
  isAdmin: boolean;
  categories?: string[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [showForm, setShowForm] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [pendingDecision, setPendingDecision] = useState<{
    proposal: GroupProposalView;
    action: "approve" | "reject";
  } | null>(null);
  const [message, setMessage] = useState("");
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(proposalSchema),
    defaultValues: {
      title: "",
      description: "",
      category: categories[0] ?? activityCategories[0],
      startsAt: "",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      locationName: "",
      city: "",
      minParticipants: "2",
      maxParticipants: "",
    },
  });

  async function createProposal(values: FormValues) {
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient().from("activity_proposals").insert({
        group_id: groupId,
        title: values.title.trim(),
        description: values.description.trim() || null,
        category: values.category,
        starts_at: new Date(values.startsAt).toISOString(),
        timezone: values.timezone,
        location_name: values.locationName.trim() || null,
        city: values.city.trim() || null,
        min_participants: Number(values.minParticipants),
        max_participants: values.maxParticipants ? Number(values.maxParticipants) : null,
      });
      if (error) throw error;
      reset();
      setShowForm(false);
      toast.success("Proposal posted!");
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not create proposal.";
      setMessage(msg);
      toast.error(msg);
    }
  }

  async function toggleInterest(proposal: GroupProposalView) {
    setBusyId(proposal.id);
    setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      if (proposal.userInterested) {
        const { error } = await supabase
          .from("proposal_interests")
          .delete()
          .eq("proposal_id", proposal.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("proposal_interests")
          .insert({ proposal_id: proposal.id });
        if (error) throw error;
      }
      router.refresh();
      toast.success(proposal.userInterested ? "Interest removed." : "Marked as interested!");
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not update interest.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusyId("");
    }
  }

  async function approve(proposalId: string) {
    setBusyId(proposalId);
    setMessage("");
    try {
      const { data: activityId, error } = await createSupabaseBrowserClient().rpc(
        "approve_activity_proposal",
        { p_proposal_id: proposalId },
      );
      if (error) throw error;
      toast.success("Proposal approved and converted to an activity!");
      router.push(`/activities/${activityId}`);
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not approve proposal.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusyId("");
      setPendingDecision(null);
    }
  }

  async function reject(proposalId: string) {
    setBusyId(proposalId);
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient()
        .from("activity_proposals")
        .update({ status: "rejected" })
        .eq("id", proposalId)
        .eq("status", "open");
      if (error) throw error;
      toast.success("Proposal rejected.");
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not reject proposal.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusyId("");
      setPendingDecision(null);
    }
  }

  return (
    <Card>
      <BlockingLoader open={isSubmitting} label="Posting proposal..." />
      <CardContent className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles aria-hidden="true" className="size-5 text-[#7c3aed]" />
            <h2 className="text-lg font-extrabold">Activity proposals</h2>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setShowForm((v) => !v)}
            className="rounded-lg bg-[#7c3aed] text-white hover:bg-[#6d28d9]"
          >
            {showForm ? "Cancel" : "Propose outing"}
          </Button>
        </div>

        {message && <p role="status" className="text-xs text-red-600">{message}</p>}

        {showForm && (
          <form onSubmit={handleSubmit(createProposal)} noValidate className="grid gap-3 rounded-xl bg-[#f7f6fb] p-4 sm:grid-cols-2">
            <label className="block text-xs font-bold sm:col-span-2">
              Title *
              <input {...register("title")} placeholder="e.g. Saturday sunrise trek" className="mt-1 h-10 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm font-normal" />
              {errors.title && <span role="alert" className="text-xs text-red-600">{errors.title.message}</span>}
            </label>
            <label className="block text-xs font-bold">
              Category
              <select {...register("category")} className="mt-1 h-10 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm font-normal">
                {categories.map((cat) => <option key={cat}>{cat}</option>)}
              </select>
            </label>
            <label className="block text-xs font-bold">
              Min interested to confirm
              <input {...register("minParticipants")} type="number" min={1} className="mt-1 h-10 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm font-normal" />
              {errors.minParticipants && <span role="alert" className="text-xs text-red-600">{errors.minParticipants.message}</span>}
            </label>
            <div className="block text-xs font-bold sm:col-span-2">
              <label htmlFor="proposal-starts">When (DD-MM-YYYY) *</label>
              <div className="mt-1">
                <Controller
                  control={control}
                  name="startsAt"
                  render={({ field }) => (
                    <DateTimeInput id="proposal-starts" value={field.value} onChange={field.onChange} />
                  )}
                />
              </div>
              {errors.startsAt && <span role="alert" className="text-xs text-red-600">{errors.startsAt.message}</span>}
            </div>
            <label className="block text-xs font-bold">
              Venue (optional)
              <input {...register("locationName")} className="mt-1 h-10 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm font-normal" />
            </label>
            <label className="block text-xs font-bold">
              City (optional)
              <input {...register("city")} className="mt-1 h-10 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm font-normal" />
            </label>
            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" disabled={isSubmitting} className="bg-[#7c3aed] text-white hover:bg-[#6d28d9]">
                {isSubmitting && <ButtonSpinner className="size-4" />}
                {isSubmitting ? "Submitting..." : "Post proposal"}
              </Button>
            </div>
          </form>
        )}

        {proposals.length ? (
          <ul className="space-y-3">
            {proposals.map((proposal) => {
              const ready = proposal.interestCount >= proposal.min_participants;
              return (
                <li key={proposal.id} className="rounded-xl border border-[#ece9f4] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="rounded-full bg-[#f1edff] px-2.5 py-0.5 text-[11px] font-bold text-[#6d28d9]">
                        {proposal.category}
                      </span>
                      <h3 className="mt-1.5 font-extrabold">{proposal.title}</h3>
                      <p className="mt-0.5 text-xs text-[#6b6880]">
                        {formatActivityDate(proposal.starts_at, proposal.timezone)}
                        {[proposal.location_name, proposal.city].filter(Boolean).length
                          ? ` · ${[proposal.location_name, proposal.city].filter(Boolean).join(", ")}`
                          : ""}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      proposal.status === "approved"
                        ? "bg-emerald-50 text-emerald-800"
                        : proposal.status === "rejected"
                          ? "bg-red-50 text-red-700"
                          : "bg-[#f7f6fb] text-[#6b6880]"
                    }`}>
                      {proposal.status}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#6b6880]">
                      {proposal.interestCount} / {proposal.min_participants} interested
                    </span>
                    {proposal.status === "open" ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant={proposal.userInterested ? "default" : "outline"}
                          disabled={Boolean(busyId)}
                          onClick={() => void toggleInterest(proposal)}
                          className={`h-8 rounded-lg ${proposal.userInterested ? "bg-[#7c3aed] text-white" : ""}`}
                        >
                          <ThumbsUp aria-hidden="true" className="size-3.5" />
                          {proposal.userInterested ? "Interested" : "I'm in"}
                        </Button>
                        {isAdmin && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={Boolean(busyId) || !ready}
                              onClick={() => setPendingDecision({ proposal, action: "approve" })}
                              className="h-8 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                              title={ready ? "Convert to group-only activity" : `Needs ${proposal.min_participants} interested`}
                            >
                              <Check aria-hidden="true" className="size-3.5" />
                              Approve
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={Boolean(busyId)}
                              onClick={() => setPendingDecision({ proposal, action: "reject" })}
                              className="h-8 rounded-lg text-red-600"
                            >
                              <X aria-hidden="true" className="size-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    ) : proposal.activity_id ? (
                      <Link href={`/activities/${proposal.activity_id}`} className="text-xs font-bold text-[#6d28d9] hover:underline">
                        View activity →
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-xl bg-[#f7f6fb] px-4 py-5 text-center text-sm text-[#6b6880]">
            No proposals yet. Pitch the next outing for your squad!
          </p>
        )}
        <ConfirmModal
          open={Boolean(pendingDecision)}
          title={
            pendingDecision?.action === "approve"
              ? "Approve this proposal?"
              : "Reject this proposal?"
          }
          description={
            pendingDecision
              ? pendingDecision.action === "approve"
                ? `"${pendingDecision.proposal.title}" will be converted into a group-only activity.`
                : `"${pendingDecision.proposal.title}" will be marked as rejected.`
              : undefined
          }
          confirmLabel={pendingDecision?.action === "approve" ? "Approve" : "Reject"}
          variant={pendingDecision?.action === "approve" ? "success" : "danger"}
          busy={Boolean(busyId)}
          onConfirm={() => {
            if (!pendingDecision) return;
            return pendingDecision.action === "approve"
              ? approve(pendingDecision.proposal.id)
              : reject(pendingDecision.proposal.id);
          }}
          onCancel={() => setPendingDecision(null)}
        />
      </CardContent>
    </Card>
  );
}
