import { Suspense } from "react";
import ProfileForm from "@/components/ProfileForm";
import { Star } from "lucide-react";
import { redirect } from "next/navigation";
import AppLoader from "@/components/AppLoader";
import ProfilePhotoUpload from "@/components/ProfilePhotoUpload";
import { Card, CardContent } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default function ProfilePage() {
  return (
    <Suspense fallback={<AppLoader label="Loading profile..." />}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) redirect("/");

  const [{ data: profile, error }, { data: reputationRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, username, bio, city, country_code, avatar_url, gender, date_of_birth, profession, interests")
      .eq("id", user.id)
      .single(),
    supabase.rpc("get_member_reputation", { p_user_id: user.id }),
  ]);
  if (error) throw error;

  const reputation = reputationRows?.[0];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold text-[#7c3aed]">Personal details</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Your profile</h1>
          <p className="mt-1.5 text-sm text-[#6b6880]">
            Help people get to know you before they join your plans.
          </p>
        </div>
        {reputation && Number(reputation.rating_count) > 0 && (
          <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
            <Star className="size-3.5 fill-amber-400 text-amber-400" />
            {Number(reputation.average_score).toFixed(1)} · {reputation.rating_count}{" "}
            {Number(reputation.rating_count) === 1 ? "rating" : "ratings"}
          </p>
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-[#7c3aed] via-[#ff5a5f] to-[#c7f464]" />
        <CardContent className="p-4 sm:p-6">
          <ProfilePhotoUpload initialPhotoUrl={profile.avatar_url} />
        </CardContent>
      </Card>

      <ProfileForm
        userId={user.id}
        profile={{
          displayName: profile.display_name ?? "",
          username: profile.username ?? "",
          bio: profile.bio ?? "",
          city: profile.city ?? "",
          countryCode: profile.country_code ?? "",
          gender: profile.gender ?? "",
          dateOfBirth: profile.date_of_birth ?? "",
          profession: profile.profession ?? "",
          interests: (profile.interests ?? []).join(", "),
        }}
      />
    </div>
  );
}
