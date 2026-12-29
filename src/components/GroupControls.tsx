"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, LogOut, Pencil, Search, Shield, Trash2, UserMinus, UserPlus, X } from "lucide-react";
import { groupSchema, invitationSearchSchema } from "@/lib/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ButtonSpinner } from "@/components/AppLoader";
import { Button } from "@/components/ui/button";
import type { z } from "zod";

type GroupFormValues = z.infer<typeof groupSchema>;
type SearchValues = z.infer<typeof invitationSearchSchema>;

export type GroupMemberView = {
  userId: string;
  displayName: string;
  username: string | null;
  role: "admin" | "member";
};

export type PendingGroupRequestView = {
  id: string;
  requesterId: string;
  requesterName: string;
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
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not update group.");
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
        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={isSubmitting} className="bg-[#7c3aed] text-white hover:bg-[#6d28d9]">
          {isSubmitting ? "Saving..." : "Save changes"}
        </Button>
      </div>
    </form>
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
  const [busy, setBusy] = useState(false);
  const [requested, setRequested] = useState(hasPendingRequest);
  const [message, setMessage] = useState("");
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [forceAdminMode, setForceAdminMode] = useState(false);
  const [newAdminId, setNewAdminId] = useState(otherMembers[0]?.userId ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const mustTransferOrDelete = isOnlyAdmin || forceAdminMode;

  useEffect(() => {
    if (!showLeaveModal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) setShowLeaveModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, showLeaveModal]);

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
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not send request.");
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
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not leave group.");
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
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not transfer ownership.");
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
      router.replace("/groups");
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not delete group.");
    } finally {
      setBusy(false);
    }
  }

  if (isMember) {
    const modal =
      showLeaveModal && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={mustTransferOrDelete ? "Before leaving this group" : "Leave this group"}
              className="fixed inset-0 z-50 grid place-items-center bg-[#17152b]/60 p-4 backdrop-blur-xs"
            >
              <button
                type="button"
                aria-label="Close modal backdrop"
                onClick={() => !busy && setShowLeaveModal(false)}
                className="absolute inset-0 cursor-default"
              />
              <div className="relative w-full max-w-md space-y-4 rounded-2xl bg-white p-6 text-[#17152b] shadow-2xl">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold">
                      {mustTransferOrDelete ? "Before you leave" : "Leave this group?"}
                    </h2>
                    <p className="mt-1 text-xs text-[#6b6880]">
                      {mustTransferOrDelete
                        ? otherMembers.length > 0
                          ? "You’re the only admin of this group. Assign another member as admin before leaving."
                          : "You’re the only member left in this group. Delete the group to leave."
                        : "You’ll lose access to group proposals and member-only outings until you rejoin."}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setShowLeaveModal(false)}
                    aria-label="Close modal"
                    className="rounded-lg p-1 text-[#6b6880] hover:bg-[#f7f6fb]"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                {message && (
                  <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                    {message}
                  </p>
                )}

                {mustTransferOrDelete ? (
                  otherMembers.length > 0 ? (
                    <div className="space-y-2.5 rounded-xl bg-[#f7f6fb] p-4">
                      <label className="block text-xs font-bold uppercase tracking-wide text-[#6b6880]">
                        Assign new group admin
                        <select
                          value={newAdminId}
                          onChange={(event) => setNewAdminId(event.target.value)}
                          className="mt-1.5 h-10 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm font-normal text-[#17152b] outline-none"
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
                        className="h-10 w-full rounded-xl bg-[#7c3aed] text-white hover:bg-[#6d28d9]"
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
                          variant="outline"
                          disabled={busy}
                          onClick={() => setConfirmDelete(true)}
                          className="h-10 w-full rounded-xl border-red-200 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                          Delete this group
                        </Button>
                      ) : (
                        <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3">
                          <p className="text-xs font-semibold text-red-800">
                            This permanently deletes the group, its members, invites, requests, and proposals.
                          </p>
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => setConfirmDelete(false)}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              disabled={busy}
                              onClick={() => void deleteGroup()}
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
                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={() => setShowLeaveModal(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => void confirmRegularLeave()}
                    >
                      {busy && <ButtonSpinner className="size-3.5" />}
                      {busy ? "Leaving..." : "Leave group"}
                    </Button>
                  </div>
                )}
              </div>
            </div>,
            document.body,
          )
        : null;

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
  const [busyId, setBusyId] = useState("");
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
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not update request.");
    } finally {
      setBusyId("");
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
            <span className="text-sm font-bold">{req.requesterName}</span>
            <div className="flex gap-1.5">
              <Button
                type="button"
                size="sm"
                disabled={Boolean(busyId)}
                onClick={() => void decide(req.id, "approved")}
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
                onClick={() => void decide(req.id, "rejected")}
                className="h-8 rounded-lg px-2.5"
              >
                <X aria-hidden="true" className="size-3.5" />
                Reject
              </Button>
            </div>
          </li>
        ))}
      </ul>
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
  const [candidates, setCandidates] = useState<{ id: string; display_name: string; username: string | null }[]>([]);
  const [invited, setInvited] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SearchValues>({ resolver: zodResolver(invitationSearchSchema) });

  async function search(values: SearchValues) {
    setMessage("");
    const term = values.query.trim().replace(/[%_*]/g, "");
    if (!term) return;
    const { data, error } = await createSupabaseBrowserClient()
      .from("profiles")
      .select("id, display_name, username")
      .neq("id", currentUserId)
      .ilike("display_name", `%${term}%`)
      .limit(15);
    if (error) {
      setMessage(error.message);
      return;
    }
    setCandidates(data);
    if (!data.length) setMessage("No members found.");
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
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not send invite.");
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
            placeholder="Search by name"
            className="h-10 w-full rounded-xl border border-[#e5e2ed] bg-white pl-9 pr-3 text-sm outline-none"
          />
        </label>
        <Button type="submit" className="h-10 rounded-xl bg-[#17152b] text-white">
          Search
        </Button>
      </form>
      {errors.query && <p role="alert" className="text-xs text-red-600">{errors.query.message}</p>}
      {message && <p role="status" className="text-xs text-[#6b6880]">{message}</p>}
      {candidates.length > 0 && (
        <ul className="divide-y divide-[#ece9f4] rounded-xl border border-[#ece9f4]">
          {candidates.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 p-2.5">
              <span className="min-w-0 truncate text-sm font-semibold">{c.display_name}</span>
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
  const [busyId, setBusyId] = useState("");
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
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not update member.");
    } finally {
      setBusyId("");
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
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{member.displayName}</p>
              <p className="text-xs text-[#6b6880]">
                {member.role === "admin" ? "Admin" : "Member"}
                {member.username ? ` · @${member.username}` : ""}
              </p>
            </div>
            {isAdmin && member.userId !== currentUserId && (
              <div className="flex shrink-0 gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={Boolean(busyId)}
                  onClick={() =>
                    void manage(member.userId, member.role === "admin" ? "demote" : "promote")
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
                  onClick={() => void manage(member.userId, "remove")}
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
    </div>
  );
}
