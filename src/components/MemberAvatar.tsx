import { UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

type MemberAvatarProps = {
  name?: string | null;
  avatarUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
};

const SIZE_CLASSES: Record<NonNullable<MemberAvatarProps["size"]>, string> = {
  xs: "size-6 text-[10px]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-11 text-sm",
  xl: "size-20 text-2xl",
};

const ICON_CLASSES: Record<NonNullable<MemberAvatarProps["size"]>, string> = {
  xs: "size-3.5",
  sm: "size-4",
  md: "size-5",
  lg: "size-5",
  xl: "size-9",
};

export default function MemberAvatar({
  name,
  avatarUrl,
  size = "md",
  className,
}: MemberAvatarProps) {
  const initial = name?.trim().slice(0, 1).toLocaleUpperCase() ?? "";

  return (
    <span
      role={avatarUrl ? "img" : undefined}
      aria-label={avatarUrl && name ? `${name} profile photo` : undefined}
      aria-hidden={!avatarUrl ? true : undefined}
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#e8defd] font-bold text-[#6d28d9] ring-1 ring-[#ece9f4]",
        SIZE_CLASSES[size],
        className,
      )}
      style={
        avatarUrl
          ? {
              backgroundImage: `url("${avatarUrl}")`,
              backgroundPosition: "center",
              backgroundSize: "cover",
            }
          : undefined
      }
    >
      {!avatarUrl &&
        (initial || <UserRound aria-hidden="true" className={ICON_CLASSES[size]} />)}
    </span>
  );
}
