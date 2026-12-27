import Link from "next/link";
import { Mail, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import LocaleSwitcher from "@/components/LocaleSwitcher";
import PwaInstallButton from "@/components/PwaInstallButton";
import SignOutButton from "@/app/dashboard/sign-out-button";
import { Card, CardContent } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) redirect("/");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-black tracking-tight">Settings</h1>
        <p className="mt-2 text-sm text-[#6b6880]">Manage your account and language preferences.</p>
      </div>
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-3">
            <Mail aria-hidden="true" className="mt-0.5 size-5 text-[#7c3aed]" />
            <div>
              <p className="font-bold">Email address</p>
              <p className="mt-1 text-sm text-[#6b6880]">{user.email}</p>
            </div>
          </div>
          <p className={`inline-flex items-center gap-1.5 text-sm font-semibold ${user.email_confirmed_at ? "text-emerald-700" : "text-amber-700"}`}>
            <ShieldCheck className="size-4" />
            {user.email_confirmed_at ? "Verified" : "Verification pending"}
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="font-bold">Sign out</p>
            <p className="mt-1 text-sm text-[#6b6880]">Sign out of GetMates on this device.</p>
          </div>
          <SignOutButton />
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="font-bold">Language</p>
            <p className="mt-1 text-sm text-[#6b6880]">Choose the language used across GetMates.</p>
          </div>
          <LocaleSwitcher />
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-5 sm:p-6">
          <p className="font-bold">Profile details</p>
          <p className="mt-1 text-sm text-[#6b6880]">Update your name, username, bio, and location.</p>
          <Link href="/profile" className="mt-4 inline-flex rounded-xl bg-[#17152b] px-4 py-2.5 text-sm font-bold text-white">
            Edit profile
          </Link>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="font-bold">GetMates app</p>
            <p className="mt-1 text-sm text-[#6b6880]">Install GetMates for quick access from your device.</p>
          </div>
          <PwaInstallButton />
        </CardContent>
      </Card>
    </div>
  );
}
