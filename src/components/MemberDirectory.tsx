"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Search } from "lucide-react";
import MemberAvatar from "@/components/MemberAvatar";
import { memberSearchSchema } from "@/lib/validation";
import { getMemberDisplayName } from "@/lib/profile";
import { Card, CardContent } from "@/components/ui/card";
import type { z } from "zod";

type Values = z.infer<typeof memberSearchSchema>;
type Member = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  bio: string | null;
  city: string | null;
};

export default function MemberDirectory({ members }: { members: Member[] }) {
  const [query, setQuery] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(memberSearchSchema) });
  const filtered = useMemo(() => {
    const term = query.toLocaleLowerCase();
    return members.filter((member) =>
      `${member.display_name ?? ""} ${member.username ?? ""} ${member.city ?? ""}`
        .toLocaleLowerCase()
        .includes(term),
    );
  }, [members, query]);

  function submit(values: Values) {
    setQuery(values.query.trim());
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit(submit)} className="flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search members</span>
          <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#89859a]" />
          <input
            {...register("query")}
            placeholder="Search by name, username, or city"
            className="h-11 w-full rounded-xl border border-[#e5e2ed] bg-white pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-[#7c3aed]/15"
          />
        </label>
        <button type="submit" className="rounded-xl bg-[#17152b] px-4 text-sm font-bold text-white">Search</button>
      </form>
      {errors.query && <p role="alert" className="text-xs text-red-600">{errors.query.message}</p>}
      {filtered.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((member) => {
            const label = getMemberDisplayName(member);
            return (
            <li key={member.id}>
              <Link href={`/members/${member.id}`} className="block h-full rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7c3aed]">
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardContent className="flex items-start gap-3 p-5">
                    <MemberAvatar name={label} avatarUrl={member.avatar_url} size="lg" />
                    <span className="min-w-0">
                      <span className="block truncate font-extrabold">{label}</span>
                      {member.display_name?.trim() && member.username && (
                        <span className="block truncate text-xs text-[#6b6880]">@{member.username}</span>
                      )}
                      {member.city && <span className="mt-1 block truncate text-xs text-[#89859a]">{member.city}</span>}
                      <span className="mt-2 line-clamp-2 block text-sm text-[#6b6880]">
                        {member.bio || "A GetMates member ready to meet new people."}
                      </span>
                    </span>
                  </CardContent>
                </Card>
              </Link>
            </li>
            );
          })}
        </ul>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <h2 className="font-bold">No members found</h2>
            <p className="mt-1 text-sm text-[#6b6880]">Try another name, username, or city.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
