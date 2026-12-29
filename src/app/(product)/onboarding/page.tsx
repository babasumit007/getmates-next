import { Suspense } from "react";
import { redirect } from "next/navigation";
import AppLoader from "@/components/AppLoader";
import OnboardingForm from "@/components/OnboardingForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default function OnboardingPage() {
  return (
    <Suspense fallback={<AppLoader label="Loading onboarding..." />}>
      <OnboardingContent />
    </Suspense>
  );
}

async function OnboardingContent() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) redirect("/");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name, city, avatar_url, onboarding_completed_at")
    .eq("id", user.id)
    .single();
  if (error) throw error;

  if (profile.onboarding_completed_at) {
    redirect("/dashboard");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="text-sm font-bold text-[#7c3aed]">Welcome to GetMates</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">Complete your profile</h1>
        <p className="mt-2 text-sm text-[#6b6880]">
          Tell the community a bit about yourself before jumping into activities and groups.
        </p>
      </div>
      <OnboardingForm
        userId={user.id}
        initialName={profile.display_name ?? ""}
        initialCity={profile.city ?? ""}
        initialPhotoUrl={profile.avatar_url}
      />
    </div>
  );
}
