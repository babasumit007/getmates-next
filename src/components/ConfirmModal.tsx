"use client";

import { useEffect, useId } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { ButtonSpinner } from "@/components/AppLoader";
import { Button } from "@/components/ui/button";

export type ConfirmModalVariant = "default" | "danger" | "success" | "warning";

export const MODAL_VARIANT_STYLES: Record<
  ConfirmModalVariant,
  {
    topBar: string;
    halo: string;
    badge: string;
    button: string;
    glow: string;
  }
> = {
  default: {
    topBar: "from-[#7C3AED] via-[#A78BFA] to-[#C7F464]",
    halo: "bg-[#7C3AED]/10 ring-[#7C3AED]/15",
    badge: "bg-gradient-to-br from-[#7C3AED] to-[#5B21B6] text-white shadow-lg shadow-violet-500/35",
    button:
      "bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white shadow-lg shadow-violet-500/25 hover:from-[#6D28D9] hover:to-[#5B21B6]",
    glow: "from-[#7C3AED]/12",
  },
  danger: {
    topBar: "from-[#FF5A5F] via-rose-500 to-orange-400",
    halo: "bg-rose-500/10 ring-rose-500/15",
    badge: "bg-gradient-to-br from-[#FF5A5F] to-rose-600 text-white shadow-lg shadow-rose-500/35",
    button:
      "bg-gradient-to-r from-[#FF5A5F] to-rose-600 text-white shadow-lg shadow-rose-500/25 hover:from-rose-600 hover:to-rose-700",
    glow: "from-[#FF5A5F]/12",
  },
  success: {
    topBar: "from-emerald-400 via-teal-500 to-[#C7F464]",
    halo: "bg-emerald-500/10 ring-emerald-500/15",
    badge: "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/35",
    button:
      "bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25 hover:from-emerald-600 hover:to-teal-700",
    glow: "from-emerald-500/12",
  },
  warning: {
    topBar: "from-amber-400 via-orange-500 to-rose-400",
    halo: "bg-amber-500/10 ring-amber-500/20",
    badge: "bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/35",
    button:
      "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/25 hover:from-amber-600 hover:to-orange-600",
    glow: "from-amber-500/12",
  },
};

export type ModalShellProps = {
  open: boolean;
  title: string;
  description?: string;
  variant?: ConfirmModalVariant;
  icon?: React.ReactNode;
  busy?: boolean;
  onClose: () => void;
  children?: React.ReactNode;
};

export function ModalShell({
  open,
  title,
  description,
  variant = "default",
  icon,
  busy = false,
  onClose,
  children,
}: ModalShellProps) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, busy, onClose]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  const styles = MODAL_VARIANT_STYLES[variant];
  const DefaultIcon =
    variant === "danger" || variant === "warning"
      ? AlertTriangle
      : variant === "success"
        ? CheckCircle2
        : Info;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      className="loader-fade-in fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto p-4 sm:p-6"
    >
      <button
        type="button"
        aria-label="Close dialog"
        disabled={busy}
        onClick={onClose}
        className="fixed inset-0 bg-[#17152b]/55 backdrop-blur-sm"
      />
      <div className="modal-enter relative my-auto max-h-[calc(100dvh-2rem)] w-full max-w-[24rem] overflow-x-hidden overflow-y-auto rounded-[28px] border border-white/80 bg-white shadow-[0_28px_70px_-16px_rgba(23,21,43,0.48)] sm:max-w-[26rem]">
        <div
          aria-hidden="true"
          className={`h-1.5 w-full bg-gradient-to-r ${styles.topBar}`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-1.5 h-32 bg-gradient-to-b ${styles.glow} to-transparent`}
        />
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
          className="absolute right-4 top-4 z-10 grid size-8 place-items-center rounded-full bg-white/80 text-[#6b6880] shadow-xs ring-1 ring-[#ece9f4] transition-all hover:bg-[#f7f6fb] hover:text-[#17152b] disabled:opacity-50"
        >
          <X aria-hidden="true" className="size-4" />
        </button>

        <div className="relative px-6 pb-6 pt-7 text-center sm:px-7 sm:pb-7 sm:pt-8">
          <div className="mx-auto mb-4 flex justify-center">
            <span
              aria-hidden="true"
              className={`grid size-[68px] place-items-center rounded-full ring-1 ${styles.halo}`}
            >
              <span
                className={`grid size-12 place-items-center rounded-2xl ${styles.badge}`}
              >
                {icon ?? <DefaultIcon className="size-6 stroke-[2.2]" />}
              </span>
            </span>
          </div>

          <h2
            id={titleId}
            className="break-words text-xl font-black tracking-tight text-[#17152b]"
          >
            {title}
          </h2>
          {description && (
            <p
              id={descriptionId}
              className="mx-auto mt-2 max-w-[34ch] break-words text-sm leading-6 text-[#6b6880]"
            >
              {description}
            </p>
          )}

          {children && <div className="mt-5 text-left">{children}</div>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export type ConfirmModalProps = {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmModalVariant;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  children?: React.ReactNode;
};

export default function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  busy = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmModalProps) {
  const styles = MODAL_VARIANT_STYLES[variant];

  return (
    <ModalShell
      open={open}
      title={title}
      description={description}
      variant={variant}
      busy={busy}
      onClose={onCancel}
    >
      {children && (
        <div className="rounded-2xl bg-[#f7f6fb] p-3.5">{children}</div>
      )}
      <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onCancel}
          className="order-2 h-11 w-full rounded-2xl border-[#e5e2ed] bg-[#f7f6fb] text-sm font-bold text-[#302d43] transition-all hover:bg-[#ece9f4] sm:order-1"
        >
          {cancelLabel}
        </Button>
        <Button
          type="button"
          disabled={busy}
          onClick={() => void onConfirm()}
          className={`order-1 h-11 w-full rounded-2xl text-sm font-bold transition-all active:scale-[0.98] sm:order-2 ${styles.button}`}
        >
          {busy && <ButtonSpinner className="size-4" />}
          {confirmLabel}
        </Button>
      </div>
    </ModalShell>
  );
}
