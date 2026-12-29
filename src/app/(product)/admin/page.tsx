import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import AdminReportRow from "@/components/AdminReportRow";
import AppLoader from "@/components/AppLoader";
import { Card, CardContent } from "@/components/ui/card";
import { getMemberDisplayName } from "@/lib/profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default function AdminPage() {
  return (
    <Suspense fallback={<AppLoader label="Loading moderation queue..." />}>
      <AdminContent />
    </Suspense>
  );
}

async function AdminContent() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) redirect("/");

  const { data: isAdmin, error: roleError } = await supabase.rpc("is_admin");
  if (roleError) throw roleError;
  if (!isAdmin) redirect("/dashboard");

  const { data: reports, error } = await supabase
    .from("reports")
    .select("id, reporter_id, target_type, target_id, reason, details, status, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;

  const reporterIds = [...new Set(reports.map((r) => r.reporter_id))];
  const { data: reporters } = reporterIds.length
    ? await supabase.from("profiles").select("id, display_name, username").in("id", reporterIds)
    : { data: [] };
  const reporterMap = new Map((reporters ?? []).map((p) => [p.id, getMemberDisplayName(p)]));

  const pendingCount = reports.filter((r) => r.status === "pending").length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[#7c3aed]">Moderation</p>
          <h1 className="mt-1 flex items-center gap-2 text-3xl font-black tracking-tight">
            <ShieldAlert className="size-7 text-[#7c3aed]" />
            Admin reports
          </h1>
          <p className="mt-2 text-sm text-[#6b6880]">
            {pendingCount} pending {pendingCount === 1 ? "report" : "reports"} awaiting review.
          </p>
        </div>
      </div>

      {reports.length ? (
        <ul className="space-y-3">
          {reports.map((report) => (
            <AdminReportRow
              key={report.id}
              reportId={report.id}
              targetType={report.target_type}
              targetId={report.target_id}
              reason={report.reason}
              details={report.details}
              status={report.status}
              reporterName={reporterMap.get(report.reporter_id) ?? "Member"}
              createdAt={report.created_at}
            />
          ))}
        </ul>
      ) : (
        <Card>
          <CardContent className="py-12 text-center text-sm text-[#6b6880]">
            No reports submitted yet.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
