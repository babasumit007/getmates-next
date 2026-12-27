"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "motion/react";
import {
  Bell,
  CalendarPlus,
  Compass,
  Handshake,
  Settings,
  UserRound,
  Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import LocaleSwitcher from "@/components/LocaleSwitcher";
import SignOutButton from "@/app/dashboard/sign-out-button";

const navigation = [
  { href: "/activities", key: "discover", icon: Compass },
  { href: "/activities/create", key: "createActivity", icon: CalendarPlus },
  { href: "/groups", key: "groups", icon: Users },
  { href: "/members", key: "members", icon: Handshake },
  { href: "/invitations", key: "invitations", icon: Handshake },
  { href: "/notifications", key: "notifications", icon: Bell },
  { href: "/profile", key: "profile", icon: UserRound },
  { href: "/settings", key: "settings", icon: Settings },
] as const;

export default function DashboardShell({
  children,
  name,
  email,
}: {
  children: React.ReactNode;
  name: string;
  email: string;
}) {
  const pathname = usePathname();
  const t = useTranslations("Navigation");

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#f7f6fb] text-[#17152b]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#ece9f4] bg-white p-5 lg:flex">
        <Link href="/dashboard" className="mb-9 flex items-center gap-2.5 font-black tracking-tight">
          <span className="grid size-9 place-items-center rounded-xl bg-[#7c3aed] text-white">G</span>
          <span className="text-xl">GetMates</span>
        </Link>
        <nav aria-label="Main navigation" className="flex-1 space-y-1">
          {navigation.map(({ href, key, icon: Icon }) => {
            const active = pathname === href || (href !== "/activities" && pathname.startsWith(`${href}/`));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-[#f1edff] text-[#6d28d9]"
                    : "text-[#6b6880] hover:bg-[#f7f6fb] hover:text-[#17152b]"
                }`}
              >
                <Icon aria-hidden="true" className="size-[18px]" />
                {t(key)}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-[#ece9f4] pt-4">
          <p className="truncate text-sm font-bold">{name}</p>
          <p className="mb-4 truncate text-xs text-[#6b6880]">{email}</p>
          <SignOutButton />
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#ece9f4] bg-white/95 px-4 backdrop-blur md:px-8 lg:ml-64">
        <Link href="/dashboard" className="flex items-center gap-2 font-black lg:hidden">
          <span className="grid size-8 place-items-center rounded-lg bg-[#7c3aed] text-white">G</span>
          GetMates
        </Link>
        <div className="hidden text-sm font-semibold text-[#6b6880] lg:block">
          Good plans. Great people.
        </div>
        <div className="ml-auto flex items-center gap-3">
          <LocaleSwitcher />
          <Link
            href="/settings"
            aria-label={t("settings")}
            className="grid size-9 place-items-center rounded-lg text-[#6b6880] hover:bg-[#f7f6fb] hover:text-[#17152b] lg:hidden"
          >
            <Settings aria-hidden="true" className="size-4" />
          </Link>
          <span className="hidden max-w-40 truncate text-sm font-semibold sm:block">{name}</span>
        </div>
      </header>

      <motion.main
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="mx-auto max-w-7xl px-4 py-7 pb-24 md:px-8 lg:ml-64 lg:pb-10"
      >
        {children}
      </motion.main>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-[#ece9f4] bg-white px-1 pb-[env(safe-area-inset-bottom)] pt-2 lg:hidden"
      >
        {navigation
          .filter(({ href }) =>
            [
              "/activities",
              "/activities/create",
              "/groups",
              "/invitations",
              "/notifications",
              "/profile",
            ].includes(href),
          )
          .map(({ href, key, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-label={t(key)}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-0 flex-col items-center gap-1 px-1 py-1 text-[10px] font-semibold ${
                  active ? "text-[#7c3aed]" : "text-[#6b6880]"
                }`}
              >
                <Icon aria-hidden="true" className="size-5" />
                <span className="max-w-full truncate">{t(key)}</span>
              </Link>
            );
          })}
      </nav>
      </div>
    </MotionConfig>
  );
}
