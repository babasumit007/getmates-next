import { Suspense } from "react";
import { redirect } from "next/navigation";
import AppLoader from "@/components/AppLoader";
import CreateActivityForm from "@/components/CreateActivityForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { activityCategories } from "@/lib/validation";

export default function CreateActivityPage() {
  return (
    <Suspense fallback={<AppLoader label="Loading form..." />}>
      <CreateActivityContent />
    </Suspense>
  );
}

async function CreateActivityContent() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) redirect("/");

  const [{ data: categoryRows }, { data: memberships }] = await Promise.all([
    supabase.from("categories").select("name").eq("is_active", true).order("sort_order"),
    supabase
      .from("group_members")
      .select("group_id")
      .eq("user_id", user.id)
      .eq("status", "active"),
  ]);

  const groupIds = [...new Set((memberships ?? []).map((m) => m.group_id))];
  const { data: groups } = groupIds.length
    ? await supabase.from("groups").select("id, name").in("id", groupIds).order("name")
    : { data: [] };

  const categories =
    categoryRows && categoryRows.length > 0
      ? categoryRows.map((c) => c.name)
      : [...activityCategories];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm font-bold text-[#7c3aed]">Bring people together</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">Plan something good</h1>
        <p className="mt-2 text-sm text-[#6b6880]">
          Create a public plan, an invite-only hangout, or a group-only outing.
        </p>
      </div>
      <CreateActivityForm categories={categories} groups={groups ?? []} />
    </div>
  );
}
