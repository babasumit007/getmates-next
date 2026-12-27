import ProfileForm from "@/components/ProfileForm";
import { redirect } from "next/navigation";
import ProfilePhotoUpload from "@/components/ProfilePhotoUpload";
import { Card, CardContent } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ProfilePage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) redirect("/");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name, username, bio, city, country_code, avatar_url")
    .eq("id", user.id)
    .single();
  if (error) throw error;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-3xl font-black tracking-tight">Your profile</h1>
        <p className="mt-2 text-sm text-[#6b6880]">Help people get to know you before they join your plans.</p>
      </div>
      <Card><CardContent className="p-5 sm:p-7"><ProfilePhotoUpload initialPhotoUrl={profile.avatar_url} /></CardContent></Card>
      <ProfileForm
        userId={user.id}
        profile={{
          displayName: profile.display_name,
          username: profile.username ?? "",
          bio: profile.bio ?? "",
          city: profile.city ?? "",
          countryCode: profile.country_code ?? "",
        }}
      />
    </div>
  );
}
