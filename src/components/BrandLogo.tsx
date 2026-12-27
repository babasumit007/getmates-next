import { Users } from "lucide-react";
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  size?: "sm" | "md";
  pulse?: boolean;
  className?: string;
};

export default function BrandLogo({
  size = "md",
  pulse = false,
  className,
}: BrandLogoProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center font-black tracking-tight",
        size === "sm" ? "gap-2" : "gap-2.5",
        className,
      )}
    >
      <span
        className={cn(
          "flex shrink-0 items-center justify-center bg-gradient-to-tr from-[#7C3AED] to-[#FF5A5F] shadow-lg",
          size === "sm" ? "size-8 rounded-xl" : "size-9 rounded-2xl",
        )}
      >
        <Users
          aria-hidden="true"
          className={cn("text-white", size === "sm" ? "size-4" : "size-5")}
        />
      </span>
      <span
        className={cn(
          "flex items-center gap-1.5",
          size === "sm" ? "text-lg" : "text-xl",
        )}
      >
        GetMates
        <span
          aria-hidden="true"
          className={cn(
            "size-2 rounded-full bg-[#C7F464]",
            pulse && "animate-pulse",
          )}
        />
      </span>
    </span>
  );
}
