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
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Your profile</h1>
          <p className="mt-2 text-sm text-[#6b6880]">Help people get to know you before they join your plans.</p>
        </div>
        {reputation && Number(reputation.rating_count) > 0 && (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
            <Star className="size-3.5 fill-amber-400 text-amber-400" />
            {Number(reputation.average_score).toFixed(1)} ({reputation.rating_count})
          </p>
        )}
      </div>
      <Card>
        <CardContent className="p-5 sm:p-7">
          <ProfilePhotoUpload initialPhotoUrl={profile.avatar_url} />
        </CardContent>
      </Card>
      <ProfileForm
        userId={user.id}
        profile={{
          displayName: profile.display_name,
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
