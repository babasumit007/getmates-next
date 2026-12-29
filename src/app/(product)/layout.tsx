import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import AppLoader from "@/components/AppLoader";
import DashboardShell from "@/components/DashboardShell";
import { AuthorizationError, requireUser } from "@/lib/authorization";
import { getMemberDisplayName } from "@/lib/profile";

export default function ProductLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<AppLoader fullScreen label="Loading your GetMates space..." size="lg" />}>
      <AuthenticatedProductShell>{children}</AuthenticatedProductShell>
    </Suspense>
  );
}

async function AuthenticatedProductShell({ children }: { children: React.ReactNode }) {
  await io();
  let session: Awaited<ReturnType<typeof requireUser>>;
  try {
    session = await requireUser();
  } catch (error) {
    if (error instanceof AuthorizationError && error.status === 401) {
      redirect("/");
    }
    throw error;
  }

  const [{ data: profile, error }, { count: unreadCount }, { data: isAdmin }] = await Promise.all([
    session.supabase
      .from("profiles")
      .select("display_name, username, avatar_url")
      .eq("id", session.user.id)
      .single(),
    session.supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", session.user.id)
      .is("read_at", null),
    session.supabase.rpc("is_admin"),
  ]);

  if (error) {
    throw error;
  }

  return (
    <DashboardShell
      name={getMemberDisplayName(profile, session.user.email ?? "Member")}
      email={session.user.email ?? ""}
      avatarUrl={profile.avatar_url}
      unreadCount={unreadCount ?? 0}
      isAdmin={Boolean(isAdmin)}
    >
      {children}
    </DashboardShell>
  );
}
