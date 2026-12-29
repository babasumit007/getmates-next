"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, LogOut, Pencil, Search, Shield, Trash2, UserMinus, UserPlus, X } from "lucide-react";
import { groupSchema, invitationSearchSchema } from "@/lib/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getMemberDisplayName } from "@/lib/profile";
import { ButtonSpinner } from "@/components/AppLoader";
import BlockingLoader from "@/components/BlockingLoader";
import ConfirmModal, { MODAL_VARIANT_STYLES, ModalShell } from "@/components/ConfirmModal";
import MemberAvatar from "@/components/MemberAvatar";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import type { z } from "zod";

type GroupFormValues = z.infer<typeof groupSchema>;
type SearchValues = z.infer<typeof invitationSearchSchema>;

export type GroupMemberView = {
  userId: string;
  displayName: string;
  username: string | null;
  avatarUrl?: string | null;
  role: "admin" | "member";
};

export type PendingGroupRequestView = {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterAvatarUrl?: string | null;
};

export function GroupEditForm({
  groupId,
  initialName,
  initialDescription,
}: {
  groupId: string;
  initialName: string;
  initialDescription: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<GroupFormValues>({
    resolver: zodResolver(groupSchema),
    defaultValues: { name: initialName, description: initialDescription },
  });

  async function save(values: GroupFormValues) {
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient().rpc("update_group", {
        p_group_id: groupId,
        p_name: values.name,
        p_description: values.description || null,
      });
      if (error) throw error;
      setEditing(false);
      toast.success("Group updated.");
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not update group.";
      setMessage(msg);
      toast.error(msg);
    }
  }

  if (!editing) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setEditing(true)}
        className="rounded-lg"
      >
        <Pencil aria-hidden="true" className="size-3.5" />
        Edit group
      </Button>
    );
  }

  return (
    <>
      <BlockingLoader open={isSubmitting} label="Saving changes..." />
      <form onSubmit={handleSubmit(save)} noValidate className="mt-4 space-y-3 rounded-xl bg-[#f7f6fb] p-4">
        {message && <p role="alert" className="text-xs text-red-600">{message}</p>}
        <label className="block text-xs font-bold uppercase tracking-wide text-[#6b6880]">
          Group name
          <input
            {...register("name")}
            maxLength={100}
            className="mt-1 h-10 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm font-normal text-[#17152b] outline-none"
          />
          {errors.name && <span role="alert" className="mt-1 block text-xs text-red-600">{errors.name.message}</span>}
        </label>
        <label className="block text-xs font-bold uppercase tracking-wide text-[#6b6880]">
          Description (max 50 words)
          <textarea
            {...register("description")}
            rows={3}
            className="mt-1 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 py-2 text-sm font-normal text-[#17152b] outline-none"
          />
          {errors.description && (
            <span role="alert" className="mt-1 block text-xs text-red-600">{errors.description.message}</span>
          )}
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" disabled={isSubmitting} onClick={() => setEditing(false)}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={isSubmitting} className="bg-[#7c3aed] text-white hover:bg-[#6d28d9]">
            {isSubmitting && <ButtonSpinner className="size-3.5" />}
            {isSubmitting ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>
    </>
  );
}

export function GroupMembershipButton({
  groupId,
  isMember,
  hasPendingRequest,
  isOnlyAdmin = false,
  otherMembers = [],
}: {
  groupId: string;
  isMember: boolean;
  hasPendingRequest: boolean;
  isOnlyAdmin?: boolean;
  otherMembers?: { userId: string; displayName: string }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [requested, setRequested] = useState(hasPendingRequest);
  const [message, setMessage] = useState("");
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [forceAdminMode, setForceAdminMode] = useState(false);
  const [newAdminId, setNewAdminId] = useState(otherMembers[0]?.userId ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const mustTransferOrDelete = isOnlyAdmin || forceAdminMode;

  async function requestJoin() {
    setBusy(true);
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient()
        .from("group_join_requests")
        .insert({ group_id: groupId });
      if (error) throw error;
      setRequested(true);
      setMessage("Join request sent to group admins.");
      toast.success("Join request sent to group admins.");
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not send request.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  function openLeaveModal() {
    setNewAdminId(otherMembers[0]?.userId ?? "");
    setConfirmDelete(false);
    setForceAdminMode(false);
    setMessage("");
    setShowLeaveModal(true);
  }

  async function confirmRegularLeave() {
    setBusy(true);
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient().rpc("leave_group", {
        p_group_id: groupId,
      });
      if (error) {
        if (error.code === "23514") {
          setForceAdminMode(true);
          setNewAdminId(otherMembers[0]?.userId ?? "");
          setMessage("You are the last admin. Assign another admin or delete the group.");
          return;
        }
        throw error;
      }
      setShowLeaveModal(false);
      toast.success("You left the group.");
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not leave group.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function transferAndLeave() {
    if (!newAdminId) {
      setMessage("Select a member to become the new admin.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient().rpc(
        "transfer_group_admin_and_leave",
        { p_group_id: groupId, p_new_admin_id: newAdminId },
      );
      if (error) throw error;
      setShowLeaveModal(false);
      toast.success("Admin transferred. You left the group.");
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not transfer ownership.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function deleteGroup() {
    setBusy(true);
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient().rpc("delete_group", {
        p_group_id: groupId,
      });
      if (error) throw error;
      setShowLeaveModal(false);
      toast.success("Group deleted.");
      router.replace("/groups");
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not delete group.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  if (isMember) {
    const leaveVariant =
      mustTransferOrDelete && otherMembers.length > 0 ? "warning" : "danger";
    const modal = (
      <ModalShell
        open={showLeaveModal}
        title={mustTransferOrDelete ? "Before you leave" : "Leave this group?"}
        description={
          mustTransferOrDelete
            ? otherMembers.length > 0
              ? "You’re the only admin of this group. Assign another member as admin before leaving."
              : "You’re the only member left in this group. Delete the group to leave."
            : "You’ll lose access to group proposals and member-only outings until you rejoin."
        }
        variant={leaveVariant}
        icon={
          mustTransferOrDelete ? (
            otherMembers.length > 0 ? (
              <Shield className="size-6 stroke-[2.2]" />
            ) : (
              <Trash2 className="size-6 stroke-[2.2]" />
            )
          ) : (
            <LogOut className="size-6 stroke-[2.2]" />
          )
        }
        busy={busy}
        onClose={() => setShowLeaveModal(false)}
      >
        <div className="space-y-4">
          {message && (
            <p role="alert" className="rounded-2xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {message}
            </p>
          )}

          {mustTransferOrDelete ? (
            otherMembers.length > 0 ? (
              <div className="space-y-3 rounded-2xl bg-[#f7f6fb] p-4">
                <label className="block text-xs font-bold uppercase tracking-wide text-[#6b6880]">
                  Assign new group admin
                  <select
                    value={newAdminId}
                    onChange={(event) => setNewAdminId(event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm font-normal text-[#17152b] outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15"
                  >
                    {otherMembers.map((member) => (
                      <option key={member.userId} value={member.userId}>
                        {member.displayName}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  type="button"
                  disabled={busy || !newAdminId}
                  onClick={() => void transferAndLeave()}
                  className={`h-11 w-full rounded-2xl text-sm font-bold ${MODAL_VARIANT_STYLES.default.button}`}
                >
                  {busy ? <ButtonSpinner /> : <Shield aria-hidden="true" className="size-4" />}
                  {busy ? "Updating..." : "Assign admin & leave"}
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {!confirmDelete ? (
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDelete(true)}
                    className={`h-11 w-full rounded-2xl text-sm font-bold ${MODAL_VARIANT_STYLES.danger.button}`}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                    Delete this group
                  </Button>
                ) : (
                  <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4">
                    <p className="text-center text-xs font-semibold leading-5 text-red-800">
                      This permanently deletes the group, its members, invites, requests, and proposals.
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() => setConfirmDelete(false)}
                        className="order-2 h-10 w-full rounded-2xl border-red-200 bg-white text-sm font-bold text-[#302d43] sm:order-1"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        disabled={busy}
                        onClick={() => void deleteGroup()}
                        className={`order-1 h-10 w-full rounded-2xl text-sm font-bold sm:order-2 ${MODAL_VARIANT_STYLES.danger.button}`}
                      >
                        {busy && <ButtonSpinner className="size-3.5" />}
                        Confirm delete
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setShowLeaveModal(false)}
                className="order-2 h-11 w-full rounded-2xl border-[#e5e2ed] bg-[#f7f6fb] text-sm font-bold text-[#302d43] hover:bg-[#ece9f4] sm:order-1"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={busy}
                onClick={() => void confirmRegularLeave()}
                className={`order-1 h-11 w-full rounded-2xl text-sm font-bold sm:order-2 ${MODAL_VARIANT_STYLES.danger.button}`}
              >
                {busy && <ButtonSpinner className="size-3.5" />}
                {busy ? "Leaving..." : "Leave group"}
              </Button>
            </div>
          )}
        </div>
      </ModalShell>
    );

    return (
      <>
        <div className="space-y-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={openLeaveModal}
            className="rounded-lg"
          >
            {busy ? <ButtonSpinner className="size-3.5" /> : <LogOut aria-hidden="true" className="size-3.5" />}
            {busy ? "Leaving..." : "Leave group"}
          </Button>
          {message && !showLeaveModal && <p role="status" className="text-xs text-red-600">{message}</p>}
        </div>
        {modal}
      </>
    );
  }

  if (requested) {
    return (
      <p className="rounded-xl bg-[#f1edff] px-3 py-2 text-xs font-bold text-[#6d28d9]">
        Join request pending
      </p>
    );
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        size="sm"
        disabled={busy}
        onClick={() => void requestJoin()}
        className="rounded-lg bg-[#7c3aed] text-white hover:bg-[#6d28d9]"
      >
        {busy ? <ButtonSpinner className="size-3.5" /> : <UserPlus aria-hidden="true" className="size-3.5" />}
        {busy ? "Sending..." : "Request to join"}
      </Button>
      {message && <p role="status" className="text-xs text-[#6b6880]">{message}</p>}
    </div>
  );
}

export function GroupPendingRequests({ requests }: { requests: PendingGroupRequestView[] }) {
  const router = useRouter();
  const toast = useToast();
  const [busyId, setBusyId] = useState("");
  const [pendingDecision, setPendingDecision] = useState<{
    req: PendingGroupRequestView;
    status: "approved" | "rejected";
  } | null>(null);
  const [message, setMessage] = useState("");

  async function decide(requestId: string, status: "approved" | "rejected") {
    setBusyId(requestId);
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient()
        .from("group_join_requests")
        .update({ status })
        .eq("id", requestId)
        .eq("status", "pending");
      if (error) throw error;
      toast.success(status === "approved" ? "Request approved." : "Request rejected.");
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not update request.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusyId("");
      setPendingDecision(null);
    }
  }

  if (!requests.length) return null;

  return (
    <div className="space-y-3">
      <h2 className="font-extrabold">Pending requests ({requests.length})</h2>
      {message && <p role="alert" className="text-xs text-red-600">{message}</p>}
      <ul className="space-y-2">
        {requests.map((req) => (
          <li key={req.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f7f6fb] p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <MemberAvatar
                name={req.requesterName}
                avatarUrl={req.requesterAvatarUrl}
                size="sm"
              />
              <span className="truncate text-sm font-bold">{req.requesterName}</span>
            </div>
            <div className="flex gap-1.5">
              <Button
                type="button"
                size="sm"
                disabled={Boolean(busyId)}
                onClick={() => setPendingDecision({ req, status: "approved" })}
                className="h-8 rounded-lg bg-[#7c3aed] px-2.5 text-white hover:bg-[#6d28d9]"
              >
                <Check aria-hidden="true" className="size-3.5" />
                Approve
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={Boolean(busyId)}
                onClick={() => setPendingDecision({ req, status: "rejected" })}
                className="h-8 rounded-lg px-2.5"
              >
                <X aria-hidden="true" className="size-3.5" />
                Reject
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <ConfirmModal
        open={Boolean(pendingDecision)}
        title={
          pendingDecision?.status === "approved"
            ? "Approve join request?"
            : "Reject join request?"
        }
        description={
          pendingDecision
            ? pendingDecision.status === "approved"
              ? `Add ${pendingDecision.req.requesterName} to this group as a member?`
              : `Decline ${pendingDecision.req.requesterName}'s request to join this group?`
            : undefined
        }
        confirmLabel={pendingDecision?.status === "approved" ? "Approve" : "Reject"}
        variant={pendingDecision?.status === "approved" ? "success" : "danger"}
        busy={Boolean(busyId)}
        onConfirm={() => {
          if (pendingDecision) {
            return decide(pendingDecision.req.id, pendingDecision.status);
          }
        }}
        onCancel={() => setPendingDecision(null)}
      />
    </div>
  );
}

export function GroupInviteMember({
  groupId,
  currentUserId,
}: {
  groupId: string;
  currentUserId: string;
}) {
  const toast = useToast();
  const [candidates, setCandidates] = useState<{ id: string; display_name: string | null; username: string | null; avatar_url: string | null }[]>([]);
  const [invited, setInvited] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SearchValues>({ resolver: zodResolver(invitationSearchSchema) });

  async function search(values: SearchValues) {
    setMessage("");
    const term = values.query.trim().replace(/[%_*]/g, "");
    if (!term) return;
    const supabase = createSupabaseBrowserClient();
    const pattern = `%${term}%`;
    const [{ data: names, error: nameError }, { data: usernames, error: usernameError }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .neq("id", currentUserId)
          .ilike("display_name", pattern)
          .limit(15),
        supabase
          .from("profiles")
          .select("id, display_name, username, avatar_url")
          .neq("id", currentUserId)
          .ilike("username", pattern)
          .limit(15),
      ]);
    const error = nameError ?? usernameError;
    if (error) {
      setMessage(error.message);
      return;
    }
    const merged = [
      ...new Map([...(names ?? []), ...(usernames ?? [])].map((p) => [p.id, p])).values(),
    ].slice(0, 15);
    setCandidates(merged);
    if (!merged.length) setMessage("No members found.");
  }

  async function invite(inviteeId: string) {
    setBusy(inviteeId);
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient()
        .from("group_invitations")
        .insert({ group_id: groupId, invitee_id: inviteeId });
      if (error) throw error;
      setInvited((prev) => [...prev, inviteeId]);
      toast.success("Group invitation sent!");
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not send invite.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-3">
      <h2 className="font-extrabold">Invite member</h2>
      <form onSubmit={handleSubmit(search)} className="flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Search members</span>
          <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#89859a]" />
          <input
            {...register("query")}
            placeholder="Search by name or username"
            className="h-10 w-full rounded-xl border border-[#e5e2ed] bg-white pl-9 pr-3 text-sm outline-none"
          />
        </label>
        <Button type="submit" disabled={isSubmitting} className="h-10 rounded-xl bg-[#17152b] text-white">
          {isSubmitting && <ButtonSpinner className="size-3.5" />}
          {isSubmitting ? "Searching..." : "Search"}
        </Button>
      </form>
      {errors.query && <p role="alert" className="text-xs text-red-600">{errors.query.message}</p>}
      {message && <p role="status" className="text-xs text-[#6b6880]">{message}</p>}
      {candidates.length > 0 && (
        <ul className="divide-y divide-[#ece9f4] rounded-xl border border-[#ece9f4]">
          {candidates.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 p-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <MemberAvatar
                  name={getMemberDisplayName(c)}
                  avatarUrl={c.avatar_url}
                  size="sm"
                />
                <span className="truncate text-sm font-semibold">{getMemberDisplayName(c)}</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={Boolean(busy) || invited.includes(c.id)}
                onClick={() => void invite(c.id)}
                className="rounded-lg"
              >
                {invited.includes(c.id) ? "Invited" : busy === c.id ? "Sending..." : "Invite"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function GroupMemberList({
  groupId,
  members,
  currentUserId,
  isAdmin,
}: {
  groupId: string;
  members: GroupMemberView[];
  currentUserId: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busyId, setBusyId] = useState("");
  const [pendingAction, setPendingAction] = useState<{
    member: GroupMemberView;
    action: "remove" | "promote" | "demote";
  } | null>(null);
  const [message, setMessage] = useState("");

  async function manage(targetUserId: string, action: "remove" | "promote" | "demote") {
    setBusyId(targetUserId);
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient().rpc("manage_group_member", {
        p_group_id: groupId,
        p_target_user_id: targetUserId,
        p_action: action,
      });
      if (error) throw error;
      toast.success(
        action === "remove"
          ? "Member removed."
          : action === "promote"
            ? "Member promoted to admin."
            : "Admin demoted to member.",
      );
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not update member.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusyId("");
      setPendingAction(null);
    }
  }

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-extrabold">Members ({members.length})</h2>
      {message && <p role="alert" className="text-xs text-red-600">{message}</p>}
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {members.map((member) => (
          <li
            key={member.userId}
            className="flex items-center justify-between gap-2 rounded-xl bg-[#f7f6fb] p-3"
          >
            <div className="flex min-w-0 items-center gap-3">
              <MemberAvatar
                name={member.displayName}
                avatarUrl={member.avatarUrl}
                size="md"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{member.displayName}</p>
                <p className="truncate text-xs text-[#6b6880]">
                  {member.role === "admin" ? "Admin" : "Member"}
                  {member.username && member.displayName !== member.username ? ` · @${member.username}` : ""}
                </p>
              </div>
            </div>
            {isAdmin && member.userId !== currentUserId && (
              <div className="flex shrink-0 gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={Boolean(busyId)}
                  onClick={() =>
                    setPendingAction({
                      member,
                      action: member.role === "admin" ? "demote" : "promote",
                    })
                  }
                  className="h-8 rounded-lg px-2 text-xs"
                  title={member.role === "admin" ? "Demote to member" : "Promote to admin"}
                >
                  <Shield aria-hidden="true" className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={Boolean(busyId)}
                  onClick={() => setPendingAction({ member, action: "remove" })}
                  className="h-8 rounded-lg px-2 text-red-600"
                  title="Remove member"
                >
                  <UserMinus aria-hidden="true" className="size-3.5" />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <ConfirmModal
        open={Boolean(pendingAction)}
        title={
          pendingAction?.action === "remove"
            ? "Remove member?"
            : pendingAction?.action === "promote"
              ? "Promote to admin?"
              : "Demote to member?"
        }
        description={
          pendingAction
            ? pendingAction.action === "remove"
              ? `Remove ${pendingAction.member.displayName} from this group?`
              : pendingAction.action === "promote"
                ? `${pendingAction.member.displayName} will be able to manage members and group settings.`
                : `${pendingAction.member.displayName} will no longer have admin permissions.`
            : undefined
        }
        confirmLabel={
          pendingAction?.action === "remove"
            ? "Remove"
            : pendingAction?.action === "promote"
              ? "Promote"
              : "Demote"
        }
        variant={
          pendingAction?.action === "remove"
            ? "danger"
            : pendingAction?.action === "demote"
              ? "warning"
              : "default"
        }
        busy={Boolean(busyId)}
        onConfirm={() => {
          if (pendingAction) {
            return manage(pendingAction.member.userId, pendingAction.action);
          }
        }}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
