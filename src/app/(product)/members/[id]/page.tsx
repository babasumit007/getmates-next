import { notFound } from "next/navigation";
import Link from "next/link";
import { MapPin, UserRound } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function MemberProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    notFound();
  }
  const supabase = await createSupabaseServerClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, display_name, username, bio, city, country_code")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  if (!profile) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/members" className="text-sm font-bold text-[#6d28d9] hover:underline">← Community</Link>
      <Card>
        <CardContent className="p-7 sm:p-9">
          <div className="grid size-16 place-items-center rounded-full bg-[#e8defd] text-[#6d28d9]">
            <UserRound className="size-8" />
          </div>
          <h1 className="mt-5 text-3xl font-black">{profile.display_name}</h1>
          {profile.username && <p className="mt-1 text-sm text-[#6b6880]">@{profile.username}</p>}
          {(profile.city || profile.country_code) && (
            <p className="mt-4 flex items-center gap-2 text-sm text-[#6b6880]">
              <MapPin className="size-4 text-[#7c3aed]" />
              {[profile.city, profile.country_code].filter(Boolean).join(", ")}
            </p>
          )}
          <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-[#6b6880]">
            {profile.bio || "This member hasn’t added a bio yet."}
          </p>
        </CardContent>
      </Card>
      <p className="text-center text-xs text-[#89859a]">
        Send an invitation from the activity you’re hosting to make a plan together.
      </p>
    </div>
  );
}
