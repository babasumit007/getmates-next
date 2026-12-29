import { cn } from "@/lib/utils";

type AppLoaderProps = {
  label?: string;
  size?: "sm" | "md" | "lg";
  fullScreen?: boolean;
  className?: string;
};

export function ButtonSpinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none",
        className,
      )}
    />
  );
}

export default function AppLoader({
  label = "Loading...",
  size = "md",
  fullScreen = false,
  className,
}: AppLoaderProps) {
  const ringSize =
    size === "sm" ? "size-5" : size === "lg" ? "size-12" : "size-9";
  const coreSize =
    size === "sm" ? "size-1.5" : size === "lg" ? "size-3" : "size-2";

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center gap-3 text-center",
        fullScreen ? "min-h-screen bg-[#f7f6fb] px-4" : "py-12",
        className,
      )}
    >
      <div className={cn("relative grid place-items-center", ringSize)}>
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-[3px] border-[#ece9f4]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-t-[#7C3AED] border-r-[#FF5A5F] motion-reduce:animate-none"
        />
        <span
          aria-hidden="true"
          className={cn(
            "animate-pulse rounded-full bg-[#C7F464] motion-reduce:animate-none",
            coreSize,
          )}
        />
      </div>
      {label && (
        <p className="text-sm font-semibold text-[#6b6880]">{label}</p>
      )}
    </div>
  );
}
