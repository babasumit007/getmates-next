"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Card, CardContent } from "@/components/ui/card";
import { formatActivityDate } from "@/lib/dates";
import type { Database } from "@/types/database";

type Activity = Database["public"]["Tables"]["activities"]["Row"];

export default function ActivityCard({
  activity,
  memberCount,
  participantCount,
}: {
  activity: Activity;
  memberCount: number;
  participantCount: number;
}) {
  const locale = useLocale();
  const t = useTranslations("Activities");
  const date = formatActivityDate(activity.starts_at, activity.timezone, locale);

  return (
    <motion.article whileHover={{ y: -3 }} transition={{ duration: 0.16 }}>
      <Card className="h-full overflow-hidden transition-shadow hover:shadow-md">
        <CardContent className="flex h-full flex-col p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <span className="rounded-full bg-[#f1edff] px-3 py-1 text-xs font-bold text-[#6d28d9]">
              {activity.category}
            </span>
            {activity.max_participants && (
              <span className="shrink-0 rounded-full bg-[#f6f4fb] px-2.5 py-1 text-xs text-[#6b6880]">
                {participantCount}/{activity.max_participants}
              </span>
            )}
          </div>
          <h2 className="text-lg font-extrabold leading-snug">{activity.title}</h2>
          <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-[#6b6880]">
            {activity.description || "A chance to meet people and enjoy something together."}
          </p>
          <div className="mt-4 space-y-2 text-sm text-[#6b6880]">
            <p className="flex items-center gap-2">
              <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-[#7c3aed]" />
              <span>{date}</span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin aria-hidden="true" className="size-4 shrink-0 text-[#7c3aed]" />
              <span className="truncate">
                {[activity.location_name, activity.city].filter(Boolean).join(" · ") || "Location to be shared"}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Users aria-hidden="true" className="size-4 shrink-0 text-[#7c3aed]" />
              <span>{t("participants", { count: memberCount })}</span>
            </p>
          </div>
          <Link
            href={`/activities/${activity.id}`}
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-[#17152b] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#322d50] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7c3aed]"
          >
            {t("viewDetails")}
          </Link>
        </CardContent>
      </Card>
    </motion.article>
  );
}
