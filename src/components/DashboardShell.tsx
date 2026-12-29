"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "motion/react";
import {
  Bell,
  CalendarPlus,
  Compass,
  Handshake,
  Menu,
  Settings,
  ShieldAlert,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import LocaleSwitcher from "@/components/LocaleSwitcher";
import BrandLogo from "@/components/BrandLogo";
import MemberAvatar from "@/components/MemberAvatar";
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
  avatarUrl = null,
  unreadCount = 0,
  isAdmin = false,
}: {
  children: React.ReactNode;
  name: string;
  email: string;
  avatarUrl?: string | null;
  unreadCount?: number;
  isAdmin?: boolean;
}) {
  const pathname = usePathname();
  const t = useTranslations("Navigation");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const renderNavLinks = (onNavigate?: () => void) => (
    <>
      {navigation.map(({ href, key, icon: Icon }) => {
        const active =
          pathname === href || (href !== "/activities" && pathname.startsWith(`${href}/`));
        const showBadge = href === "/notifications" && unreadCount > 0;
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
              active
                ? "bg-[#f1edff] text-[#6d28d9]"
                : "text-[#6b6880] hover:bg-[#f7f6fb] hover:text-[#17152b]"
            }`}
          >
            <Icon aria-hidden="true" className="size-[18px]" />
            <span className="flex-1">{t(key)}</span>
            {showBadge && (
              <span className="rounded-full bg-[#ff5a5f] px-2 py-0.5 text-[11px] font-bold text-white">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Link>
        );
      })}
      {isAdmin && (
        <Link
          href="/admin"
          onClick={onNavigate}
          aria-current={pathname.startsWith("/admin") ? "page" : undefined}
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
            pathname.startsWith("/admin")
              ? "bg-[#f1edff] text-[#6d28d9]"
              : "text-[#6b6880] hover:bg-[#f7f6fb] hover:text-[#17152b]"
          }`}
        >
          <ShieldAlert aria-hidden="true" className="size-[18px]" />
          <span className="flex-1">Admin</span>
        </Link>
      )}
    </>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen overflow-x-clip bg-[#f7f6fb] text-[#17152b]">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#ece9f4] bg-white p-5 lg:flex">
          <Link href="/dashboard" className="mb-9 flex items-center">
            <BrandLogo />
          </Link>
          <nav aria-label="Main navigation" className="flex-1 space-y-1">
            {renderNavLinks()}
          </nav>
          <div className="border-t border-[#ece9f4] pt-4">
            <Link href="/profile" className="mb-4 flex items-center gap-3 rounded-xl p-1 -m-1 transition-colors hover:bg-[#f7f6fb]">
              <MemberAvatar name={name} avatarUrl={avatarUrl} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{name}</p>
                <p className="truncate text-xs text-[#6b6880]">{email}</p>
              </div>
            </Link>
            <SignOutButton />
          </div>
        </aside>

        {/* Mobile slide-over hamburger drawer */}
        {menuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMenuOpen(false)}
              className="absolute inset-0 bg-[#17152b]/50 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -288 }}
              animate={{ x: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="relative flex h-full w-72 max-w-[85vw] flex-col bg-white p-5 shadow-2xl"
            >
              <div className="mb-7 flex items-center justify-between gap-2">
                <Link href="/dashboard" onClick={() => setMenuOpen(false)} className="flex items-center">
                  <BrandLogo size="sm" />
                </Link>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  className="grid size-9 place-items-center rounded-lg text-[#6b6880] hover:bg-[#f7f6fb] hover:text-[#17152b]"
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
              </div>
              <nav aria-label="Mobile navigation" className="flex-1 space-y-1 overflow-y-auto">
                {renderNavLinks(() => setMenuOpen(false))}
              </nav>
              <div className="border-t border-[#ece9f4] pt-4">
                <Link
                  href="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="mb-4 flex items-center gap-3 rounded-xl p-1 -m-1 transition-colors hover:bg-[#f7f6fb]"
                >
                  <MemberAvatar name={name} avatarUrl={avatarUrl} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{name}</p>
                    <p className="truncate text-xs text-[#6b6880]">{email}</p>
                  </div>
                </Link>
                <SignOutButton />
              </div>
            </motion.aside>
          </div>
        )}

        {/* Top header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#ece9f4] bg-white/95 px-4 backdrop-blur md:px-8 lg:ml-64">
          <div className="flex items-center gap-2.5 lg:hidden">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
              className="relative grid size-10 place-items-center rounded-xl text-[#17152b] hover:bg-[#f7f6fb]"
            >
              <Menu aria-hidden="true" className="size-5" />
              {unreadCount > 0 && (
                <span
                  aria-label={`${unreadCount} unread notifications`}
                  className="absolute right-2 top-2 size-2 rounded-full bg-[#ff5a5f]"
                />
              )}
            </button>
            <Link href="/dashboard" className="flex items-center">
              <BrandLogo size="sm" />
            </Link>
          </div>
          <div className="hidden items-center gap-2 lg:flex">
            <span className="text-sm font-semibold text-[#6b6880]">Good plans. Great people.</span>
          </div>
          <div className="ml-auto flex items-center gap-2.5">
            <Link
              href="/activities/create"
              className="hidden items-center gap-1.5 rounded-full bg-[#f1edff] px-3 py-1.5 text-xs font-bold text-[#6d28d9] hover:bg-[#e5dcff] md:inline-flex"
            >
              + Activity
            </Link>
            <Link
              href="/groups/create"
              className="hidden items-center gap-1.5 rounded-full bg-[#c7f464] px-3 py-1.5 text-xs font-bold text-[#17152b] hover:bg-[#b8e84c] md:inline-flex"
            >
              + Group
            </Link>
            <LocaleSwitcher />
            <Link
              href="/profile"
              className="flex items-center gap-2 rounded-full py-0.5 pl-0.5 pr-1 transition-colors hover:bg-[#f7f6fb] sm:pr-2.5"
            >
              <MemberAvatar name={name} avatarUrl={avatarUrl} size="sm" />
              <span className="hidden max-w-40 truncate text-sm font-semibold sm:block">{name}</span>
            </Link>
          </div>
        </header>

        <motion.main
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="mx-auto max-w-7xl px-4 py-7 pb-10 md:px-8 lg:ml-64"
        >
          {children}
        </motion.main>
      </div>
    </MotionConfig>
  );
}
