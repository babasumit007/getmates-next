import { NextResponse } from "next/server";
import { AuthorizationError, requireUser } from "@/lib/authorization";

export async function GET() {
  let session: Awaited<ReturnType<typeof requireUser>>;

  try {
    session = await requireUser();
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }

  const { data: profile, error: profileError } = await session.supabase
    .from("profiles")
    .select("id, display_name, avatar_url, bio")
    .eq("id", session.user.id)
    .single();

  if (profileError) {
    return NextResponse.json({ error: profileError.message }, { status: 500 });
  }

  const { data: isAdmin, error: roleError } = await session.supabase.rpc("is_admin");
  if (roleError) {
    return NextResponse.json({ error: roleError.message }, { status: 500 });
  }

  return NextResponse.json({
    id: session.user.id,
    email: session.user.email,
    emailVerified: Boolean(session.user.email_confirmed_at),
    isAdmin,
    profile: {
      id: profile.id,
      name: profile.display_name,
      photoUrl: profile.avatar_url,
      bio: profile.bio,
    },
  });
}
