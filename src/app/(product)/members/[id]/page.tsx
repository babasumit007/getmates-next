import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Briefcase, MapPin, Star, UserRound } from "lucide-react";
import AppLoader from "@/components/AppLoader";
import ReportBlockModal from "@/components/ReportBlockModal";
import { Card, CardContent } from "@/components/ui/card";
import { getMemberDisplayName } from "@/lib/profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default function MemberProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AppLoader label="Loading member profile..." />}>
      <MemberProfileContent params={params} />
    </Suspense>
  );
}

async function MemberProfileContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    notFound();
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) redirect("/");

  const [
    { data: profile, error },
    { data: isBlocked, error: blockedError },
    { data: ownBlock },
    { data: reputationRows },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, display_name, username, bio, city, country_code, avatar_url, profession, interests")
      .eq("id", id)
      .maybeSingle(),
    user.id === id
      ? Promise.resolve({ data: false, error: null })
      : supabase.rpc("is_blocked_with_current_user", { p_other_user_id: id }),
    user.id === id
      ? Promise.resolve({ data: null, error: null })
      : supabase
          .from("blocks")
          .select("id")
          .eq("blocker_user_id", user.id)
          .eq("blocked_user_id", id)
          .maybeSingle(),
    supabase.rpc("get_member_reputation", { p_user_id: id }),
  ]);

  if (error) throw error;
  if (blockedError) throw blockedError;
  if (!profile) notFound();
  if (isBlocked && !ownBlock) notFound();

  const reputation = reputationRows?.[0];
  const interests = profile.interests ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-4">
        <Link href="/members" className="text-sm font-bold text-[#6d28d9] hover:underline">
          ← Community
        </Link>
        {user.id !== profile.id && (
          <ReportBlockModal
            targetType="user"
            targetId={profile.id}
            targetLabel={getMemberDisplayName(profile)}
            allowBlock
            alreadyBlocked={Boolean(ownBlock)}
          />
        )}
      </div>
      <Card>
        <CardContent className="p-7 sm:p-9">
          <div
            className="grid size-20 place-items-center overflow-hidden rounded-full bg-[#e8defd] text-[#6d28d9]"
            style={
              profile.avatar_url
                ? {
                    backgroundImage: `url("${profile.avatar_url}")`,
                    backgroundPosition: "center",
                    backgroundSize: "cover",
                  }
                : undefined
            }
          >
            {!profile.avatar_url && <UserRound className="size-9" />}
          </div>
          <h1 className="mt-5 text-3xl font-black">{getMemberDisplayName(profile)}</h1>
          {profile.display_name?.trim() && profile.username && (
            <p className="mt-1 text-sm text-[#6b6880]">@{profile.username}</p>
          )}
          {reputation && Number(reputation.rating_count) > 0 && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
              <Star className="size-3.5 fill-amber-400 text-amber-400" />
              {Number(reputation.average_score).toFixed(1)} · {reputation.rating_count}{" "}
              {Number(reputation.rating_count) === 1 ? "rating" : "ratings"}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-4 text-sm text-[#6b6880]">
            {profile.profession && (
              <p className="flex items-center gap-2">
                <Briefcase className="size-4 text-[#7c3aed]" />
                {profile.profession}
              </p>
            )}
            {(profile.city || profile.country_code) && (
              <p className="flex items-center gap-2">
                <MapPin className="size-4 text-[#7c3aed]" />
                {[profile.city, profile.country_code].filter(Boolean).join(", ")}
              </p>
            )}
          </div>
          <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-[#6b6880]">
            {profile.bio || "This member hasn’t added a bio yet."}
          </p>
          {interests.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {interests.map((interest) => (
                <span
                  key={interest}
                  className="rounded-full bg-[#f1edff] px-3 py-1 text-xs font-semibold text-[#6d28d9]"
                >
                  {interest}
                </span>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <p className="text-center text-xs text-[#89859a]">
        Send an invitation from the activity you’re hosting to make a plan together.
      </p>
    </div>
  );
}
