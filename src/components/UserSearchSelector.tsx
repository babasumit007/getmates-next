"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { ButtonSpinner } from "@/components/AppLoader";
import MemberAvatar from "@/components/MemberAvatar";
import { getMemberDisplayName } from "@/lib/profile";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type UserSearchCandidate = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
};

export default function UserSearchSelector({
  excludeUserId,
  placeholder = "Search members by name or username...",
  renderAction,
}: {
  excludeUserId: string;
  placeholder?: string;
  renderAction: (candidate: UserSearchCandidate) => React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserSearchCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const term = query.trim().replace(/[%_*]/g, "");
    if (term.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const supabase = createSupabaseBrowserClient();
        const pattern = `%${term}%`;
        const [{ data: names, error: nameError }, { data: usernames, error: usernameError }] =
          await Promise.all([
            supabase
              .from("profiles")
              .select("id, display_name, username, avatar_url")
              .neq("id", excludeUserId)
              .ilike("display_name", pattern)
              .limit(10),
            supabase
              .from("profiles")
              .select("id, display_name, username, avatar_url")
              .neq("id", excludeUserId)
              .ilike("username", pattern)
              .limit(10),
          ]);
        if (nameError || usernameError) {
          throw nameError ?? usernameError;
        }
        if (!cancelled) {
          const merged = [
            ...new Map([...(names ?? []), ...(usernames ?? [])].map((p) => [p.id, p])).values(),
          ].slice(0, 10);
          setResults(merged);
        }
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "Could not search members.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [excludeUserId, query]);

  const activeTerm = query.trim().replace(/[%_*]/g, "");
  const visibleResults = activeTerm.length >= 2 ? results : [];

  return (
    <div className="space-y-2.5">
      <label className="relative block">
        <span className="sr-only">{placeholder}</span>
        <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#89859a]" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
          className="h-10 w-full rounded-xl border border-[#e5e2ed] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15"
        />
      </label>
      {loading && (
        <p role="status" className="flex items-center gap-2 text-xs text-[#89859a]">
          <ButtonSpinner className="size-3.5 text-[#7c3aed]" />
          Searching...
        </p>
      )}
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      {visibleResults.length > 0 && (
        <ul className="divide-y divide-[#ece9f4] rounded-xl border border-[#ece9f4] bg-white">
          {visibleResults.map((candidate) => (
            <li key={candidate.id} className="flex items-center justify-between gap-3 p-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <MemberAvatar
                  name={getMemberDisplayName(candidate)}
                  avatarUrl={candidate.avatar_url}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{getMemberDisplayName(candidate)}</p>
                  {candidate.display_name?.trim() && candidate.username && (
                    <p className="truncate text-xs text-[#6b6880]">@{candidate.username}</p>
                  )}
                </div>
              </div>
              {renderAction(candidate)}
            </li>
          ))}
        </ul>
      )}
      {activeTerm.length >= 2 && !loading && !visibleResults.length && !error && (
        <p className="text-xs text-[#89859a]">No members matched that search.</p>
      )}
    </div>
  );
}
