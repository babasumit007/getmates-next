"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastKind = "success" | "error" | "info";

type ToastItem = {
  id: number;
  kind: ToastKind;
  message: string;
  closing?: boolean;
};

type ToastApi = {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
};

const TOAST_DURATION_MS = 4500;
const TOAST_EXIT_MS = 200;

const ToastContext = createContext<ToastApi | null>(null);

const noopToast: ToastApi = {
  success: () => {},
  error: () => {},
  info: () => {},
};

const TOAST_META: Record<
  ToastKind,
  {
    title: string;
    card: string;
    badge: string;
    titleColor: string;
    bar: string;
  }
> = {
  success: {
    title: "Success",
    card: "border-emerald-200/80 ring-1 ring-emerald-500/10",
    badge: "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/30",
    titleColor: "text-emerald-800",
    bar: "bg-gradient-to-r from-emerald-400 to-teal-500",
  },
  error: {
    title: "Something went wrong",
    card: "border-rose-200/80 ring-1 ring-[#FF5A5F]/15",
    badge: "bg-gradient-to-br from-[#FF5A5F] to-rose-600 text-white shadow-rose-500/30",
    titleColor: "text-rose-700",
    bar: "bg-gradient-to-r from-[#FF5A5F] to-rose-500",
  },
  info: {
    title: "Notice",
    card: "border-[#c4b5fd]/80 ring-1 ring-[#7C3AED]/15",
    badge: "bg-gradient-to-br from-[#7C3AED] to-[#FF5A5F] text-white shadow-violet-500/30",
    titleColor: "text-[#5b21b6]",
    bar: "bg-gradient-to-r from-[#7C3AED] via-[#FF5A5F] to-[#C7F464]",
  },
};

export function useToast(): ToastApi {
  return useContext(ToastContext) ?? noopToast;
}

export default function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [mounted, setMounted] = useState(false);
  const nextId = useRef(1);
  const timers = useRef<Map<number, number>>(new Map());
  const exitTimers = useRef<Map<number, number>>(new Map());

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    const activeTimers = timers.current;
    const activeExitTimers = exitTimers.current;
    return () => {
      window.cancelAnimationFrame(frame);
      for (const timer of activeTimers.values()) {
        window.clearTimeout(timer);
      }
      activeTimers.clear();
      for (const timer of activeExitTimers.values()) {
        window.clearTimeout(timer);
      }
      activeExitTimers.clear();
    };
  }, []);

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
    if (exitTimers.current.has(id)) return;

    setToasts((current) =>
      current.map((item) => (item.id === id ? { ...item, closing: true } : item)),
    );

    const exitTimer = window.setTimeout(() => {
      exitTimers.current.delete(id);
      setToasts((current) => current.filter((item) => item.id !== id));
    }, TOAST_EXIT_MS);
    exitTimers.current.set(id, exitTimer);
  }, []);

  const push = useCallback(
    (kind: ToastKind, message: string) => {
      const trimmed = message.trim();
      if (!trimmed) return;
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-3), { id, kind, message: trimmed }]);
      const timer = window.setTimeout(() => dismiss(id), TOAST_DURATION_MS);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push("success", message),
      error: (message) => push("error", message),
      info: (message) => push("info", message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {mounted &&
        toasts.length > 0 &&
        createPortal(
          <div
            aria-label="Notifications"
            className="pointer-events-none fixed left-4 right-4 top-4 z-[130] flex flex-col gap-2.5 sm:left-auto sm:right-5 sm:top-5 sm:w-[23rem]"
          >
            {toasts.map((toast) => {
              const Icon =
                toast.kind === "success"
                  ? CheckCircle2
                  : toast.kind === "error"
                    ? AlertCircle
                    : Info;
              const meta = TOAST_META[toast.kind];

              return (
                <div
                  key={toast.id}
                  role={toast.kind === "error" ? "alert" : "status"}
                  aria-live="polite"
                  className={`pointer-events-auto relative overflow-hidden rounded-2xl border bg-white/95 shadow-[0_18px_45px_-12px_rgba(23,21,43,0.28)] backdrop-blur-md ${meta.card} ${
                    toast.closing ? "toast-exit" : "toast-enter"
                  }`}
                >
                  <div className="flex items-start gap-3 px-4 py-3.5 pr-3">
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl shadow-md ${meta.badge}`}
                    >
                      <Icon className="size-4 stroke-[2.4]" />
                    </span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className={`text-[11px] font-extrabold uppercase tracking-wider ${meta.titleColor}`}>
                        {meta.title}
                      </p>
                      <p className="mt-0.5 break-words text-[13px] font-medium leading-5 text-[#37344d]">
                        {toast.message}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => dismiss(toast.id)}
                      aria-label="Dismiss notification"
                      className="grid size-7 shrink-0 place-items-center rounded-lg text-[#8c88a1] transition-colors hover:bg-[#f1edff] hover:text-[#17152b]"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  <div className="h-[3px] w-full bg-[#f1edff]">
                    <div
                      aria-hidden="true"
                      className={`toast-progress h-full w-full ${meta.bar}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </ToastContext.Provider>
  );
}
