import { Suspense } from "react";
import AppLoader from "@/components/AppLoader";
import MemberDirectory from "@/components/MemberDirectory";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default function MembersPage() {
  return (
    <Suspense fallback={<AppLoader label="Loading members..." />}>
      <MembersContent />
    </Suspense>
  );
}

async function MembersContent() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) redirect("/");

  const { data: members, error } = await supabase
    .from("profiles")
    .select("id, display_name, username, avatar_url, bio, city")
    .neq("id", user.id)
    .order("display_name", { nullsFirst: false })
    .order("username")
    .limit(100);
  if (error) throw error;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-bold text-[#7c3aed]">Your next plan starts with people</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">Meet the community</h1>
        <p className="mt-2 text-sm text-[#6b6880]">Discover GetMates members and invite them to your activities.</p>
      </div>
      <MemberDirectory members={members} />
    </div>
  );
}
