import { Suspense } from "react";
import { redirect } from "next/navigation";
import DashboardShell from "@/components/DashboardShell";
import { AuthorizationError, requireUser } from "@/lib/authorization";

export default function ProductLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-screen place-items-center bg-[#f7f6fb] px-4 text-sm text-[#6b6880]">
          Loading your GetMates space...
        </main>
      }
    >
      <AuthenticatedProductShell>{children}</AuthenticatedProductShell>
    </Suspense>
  );
}

async function AuthenticatedProductShell({ children }: { children: React.ReactNode }) {
  let session: Awaited<ReturnType<typeof requireUser>>;
  try {
    session = await requireUser();
  } catch (error) {
    if (error instanceof AuthorizationError && error.status === 401) {
      redirect("/");
    }
    throw error;
  }

  const { data: profile, error } = await session.supabase
    .from("profiles")
    .select("display_name")
    .eq("id", session.user.id)
    .single();

  if (error) {
    throw error;
  }

  return (
    <DashboardShell name={profile.display_name} email={session.user.email ?? ""}>
      {children}
    </DashboardShell>
  );
}
