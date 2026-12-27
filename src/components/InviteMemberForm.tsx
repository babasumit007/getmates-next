"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Search, UserPlus } from "lucide-react";
import { invitationSearchSchema } from "@/lib/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import type { z } from "zod";

type SearchValues = z.infer<typeof invitationSearchSchema>;
type Candidate = { id: string; display_name: string; username: string | null };

export default function InviteMemberForm({
  activityId,
  userId,
}: {
  activityId: string;
  userId: string;
}) {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [sentTo, setSentTo] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const [searched, setSearched] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SearchValues>({ resolver: zodResolver(invitationSearchSchema) });

  async function search(values: SearchValues) {
    setMessage("");
    setCandidates([]);
    setSearched(true);
    const term = values.query.trim().replace(/[%_*]/g, "");
    if (!term) {
      setMessage("Enter a name or username to search.");
      return;
    }

    const supabase = createSupabaseBrowserClient();
    const pattern = `%${term}%`;
    try {
      const [{ data: names, error: nameError }, { data: usernames, error: usernameError }] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("id, display_name, username")
            .neq("id", userId)
            .ilike("display_name", pattern)
            .limit(25),
          supabase
            .from("profiles")
            .select("id, display_name, username")
            .neq("id", userId)
            .ilike("username", pattern)
            .limit(25),
        ]);

      if (nameError || usernameError) {
        setMessage(nameError?.message ?? usernameError?.message ?? "Could not search members.");
        return;
      }
      setCandidates([...new Map([...names, ...usernames].map((person) => [person.id, person])).values()]);
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not search members.");
    }
  }

  async function invite(inviteeId: string) {
    setBusy(inviteeId);
    setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from("activity_invitations")
        .insert({ activity_id: activityId, invitee_id: inviteeId });
      if (error) throw error;
      setSentTo((current) => [...current, inviteeId]);
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not send this invitation.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-3">
      <form onSubmit={handleSubmit(search)} className="flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search members by name or username</span>
          <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#89859a]" />
          <input
            {...register("query")}
            placeholder="Search members by name or username"
            className="h-10 w-full rounded-xl border border-[#e5e2ed] bg-white pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-[#7c3aed]/15"
          />
        </label>
        <Button type="submit" className="h-10 rounded-xl bg-[#17152b] text-white hover:bg-[#322d50]">
          Search
        </Button>
      </form>
      {errors.query && <p role="alert" className="text-xs text-red-600">{errors.query.message}</p>}
      {message && <p role="status" className="text-sm text-[#6b6880]">{message}</p>}
      {candidates.length > 0 && (
        <ul className="divide-y divide-[#ece9f4] rounded-xl border border-[#ece9f4]">
          {candidates.map((candidate) => (
            <li key={candidate.id} className="flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{candidate.display_name}</p>
                {candidate.username && <p className="truncate text-xs text-[#6b6880]">@{candidate.username}</p>}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={Boolean(busy) || sentTo.includes(candidate.id)}
                onClick={() => void invite(candidate.id)}
                className="rounded-lg"
              >
                <UserPlus aria-hidden="true" />
                {sentTo.includes(candidate.id) ? "Invited" : busy === candidate.id ? "Sending..." : "Invite"}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {!candidates.length && message === "" && (
        <p className="text-xs text-[#89859a]">
          {searched ? "No members matched that search." : "Search for a GetMates member to invite."}
        </p>
      )}
    </div>
  );
}
