"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import ActivityHeroSlideshow from "./ActivityHeroSlideshow";
import { ButtonSpinner } from "./AppLoader";
import BlockingLoader from "./BlockingLoader";
import BrandLogo from "./BrandLogo";
import { useToast } from "./ToastProvider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getPublicEnv } from "@/lib/env";
import { authExperienceSchema } from "@/lib/validation";

type Mode = "signup" | "login" | "forgot_password";
type AuthValues = z.infer<typeof authExperienceSchema>;

export default function LoginExperience() {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>("signup");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [signupSent, setSignupSent] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors: fieldErrors },
  } = useForm<AuthValues>({
    resolver: zodResolver(authExperienceSchema),
    defaultValues: { mode: "signup", email: "", password: "", confirmPassword: "" },
  });
  const email = useWatch({ control, name: "email" }) ?? "";
  const password = useWatch({ control, name: "password" }) ?? "";
  const emailRegistration = register("email");

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("auth_error")) return;

    const frame = window.requestAnimationFrame(() => {
      setError("That email link is invalid or expired. Please try again.");
    });
    url.searchParams.delete("auth_error");
    window.history.replaceState({}, "", url);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const switchMode = (nextMode: Mode) => {
    setMode(nextMode);
    setValue("mode", nextMode);
    setError("");
    setResetSent(false);
    setSignupSent(false);
    window.setTimeout(() => emailRef.current?.focus(), 100);
  };

  const submit = async (values: AuthValues) => {
    setError("");

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const env = getPublicEnv();
      const callbackUrl = (nextPath: string) => {
        const origin =
          typeof window !== "undefined" && window.location.origin
            ? window.location.origin
            : env.NEXT_PUBLIC_SITE_URL;
        const url = new URL("/auth/callback", origin);
        url.searchParams.set("next", nextPath);
        return url.toString();
      };

      if (values.mode === "forgot_password") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(values.email, {
          redirectTo: callbackUrl("/reset-password"),
        });
        if (resetError) throw resetError;
        setResetSent(true);
        toast.success("Password reset email sent. Check your inbox.");
      } else if (values.mode === "signup") {
        const { data, error: signupError } = await supabase.auth.signUp({
          email: values.email,
          password: values.password,
          options: {
            emailRedirectTo: callbackUrl("/dashboard"),
          },
        });
        if (signupError) throw signupError;
        if (data.session) {
          toast.success("Account created! Welcome to GetMates.");
          router.replace("/dashboard");
          router.refresh();
        } else {
          setSignupSent(true);
          toast.success("Account created! Verify your email before signing in.");
        }
      } else {
        const { error: signinError } = await supabase.auth.signInWithPassword({
          email: values.email,
          password: values.password,
        });
        if (signinError) throw signinError;
        toast.success("Welcome back!");
        router.replace("/dashboard");
        router.refresh();
      }
    } catch (caught) {
      const msg =
        caught instanceof Error ? caught.message : "Authentication failed. Please try again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#17152B] text-white flex flex-col relative overflow-x-hidden">
      <BlockingLoader
        open={loading}
        label={
          mode === "forgot_password"
            ? "Sending reset email..."
            : mode === "signup"
              ? "Creating account..."
              : "Signing in..."
        }
      />
      <header className="sticky top-0 z-30 w-full bg-[#17152B]/95 backdrop-blur-md border-b border-white/10 px-4 sm:px-6 lg:px-10 py-2.5 sm:py-3 flex items-center justify-between">
        <BrandLogo pulse />
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold ${mode === "login" ? "bg-white/15 text-white border border-white/20" : "text-white/70 hover:bg-white/10"}`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className="px-4 py-1.5 rounded-xl text-xs sm:text-sm font-bold bg-[#7C3AED] hover:bg-[#6D28D9] shadow-lg"
          >
            Get Started
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-4 flex flex-col justify-center">
        <div className="lg:hidden mb-6 text-left">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#7C3AED]/20 text-[#C7F464] border border-[#7C3AED]/30 font-semibold text-[11px] mb-2">
            <Sparkles className="h-3 w-3" />
            Activities with Friends
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Good plans.{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#C7F464] via-[#35D6ED] to-[#FF5A5F]">
              Great people.
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-[#F1EDFF]/85 mt-1.5 max-w-md">
            Find people to hang out with, join groups, and turn your free time into shared
            experiences.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 xl:gap-10 items-center w-full">
          <div className="lg:col-span-7">
            <ActivityHeroSlideshow />
          </div>
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="hidden lg:block mb-4 text-left">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#7C3AED]/20 text-[#C7F464] border border-[#7C3AED]/30 font-semibold text-[11px] mb-2">
                <Sparkles className="h-3 w-3" />
                Activities with Friends
              </div>
              <h1 className="text-2xl xl:text-3xl font-black tracking-tight leading-tight">
                Good plans.
                <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#C7F464] via-[#35D6ED] to-[#FF5A5F]">
                  Great people.
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-[#F1EDFF]/85 mt-1.5">
                Find people to hang out with, join groups, and turn your free time into shared
                experiences.
              </p>
            </div>

            <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-5 text-[#17152B] shadow-2xl border border-[#F1EDFF]/80 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#7C3AED] via-[#FF5A5F] to-[#C7F464]" />

              {mode !== "forgot_password" && (
                <div className="flex p-1 bg-[#FAF9F6] rounded-xl mb-3.5 border border-gray-200/70">
                  <button
                    type="button"
                    onClick={() => switchMode("signup")}
                    className={`flex-1 py-1.5 text-xs sm:text-sm font-bold rounded-lg ${mode === "signup" ? "bg-white text-[#7C3AED] shadow" : "text-[#6B6880]"}`}
                  >
                    Get Started
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className={`flex-1 py-1.5 text-xs sm:text-sm font-bold rounded-lg ${mode === "login" ? "bg-white text-[#7C3AED] shadow" : "text-[#6B6880]"}`}
                  >
                    Log in
                  </button>
                </div>
              )}

              <div className="mb-4">
                <h2 className="text-lg sm:text-xl font-extrabold flex items-center justify-between">
                  <span>
                    {mode === "forgot_password"
                      ? "Reset Password"
                      : mode === "signup"
                        ? "Join GetMates"
                        : "Welcome Back"}
                  </span>
                  {mode === "signup" && (
                    <span className="text-[11px] text-[#7C3AED] bg-[#F1EDFF] px-2 py-0.5 rounded-full">
                      Free email signup
                    </span>
                  )}
                </h2>
                <p className="text-xs text-[#6B6880] mt-0.5">
                  {mode === "forgot_password"
                    ? "Enter your registered email to receive a password reset link."
                    : mode === "signup"
                      ? "Create your account with email and a secure password."
                      : "Log in with your email and password to access your plans."}
                </p>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-[#FF5A5F] p-2.5 rounded-xl mb-4 text-xs flex items-start gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#FF5A5F] mt-1.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {(resetSent && mode === "forgot_password") || (signupSent && mode === "signup") ? (
                <div className="space-y-3">
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3.5 rounded-xl text-xs">
                    <div className="flex items-center gap-1.5 font-bold">
                      <CheckCircle2 className="h-4 w-4" />
                      {mode === "signup" ? "Check Your Email" : "Password Reset Sent"}
                    </div>
                    <p className="mt-2">
                      {mode === "signup"
                        ? "Your account is ready. Verify your email using the link we sent before signing in."
                        : "If an account exists for this email, password reset instructions have been sent."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7C3AED]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Log in
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit(submit)} noValidate className="space-y-3.5">
                  <input type="hidden" {...register("mode")} />
                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-[11px] font-bold uppercase tracking-wider mb-1"
                    >
                      {mode === "forgot_password" ? "Account Email" : "Email Address"}
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B6880]" />
                      <input
                        {...emailRegistration}
                        ref={(node) => {
                          emailRegistration.ref(node);
                          emailRef.current = node;
                        }}
                        id="auth-email"
                        type="email"
                        placeholder="you@example.com"
                        aria-invalid={Boolean(fieldErrors.email)}
                        className="block w-full pl-9 pr-3 py-3 bg-[#FAF9F6] border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                      />
                    </div>
                    {fieldErrors.email && <p role="alert" className="mt-1 text-xs text-red-600">{fieldErrors.email.message}</p>}
                  </div>

                  {mode !== "forgot_password" && (
                    <div>
                      <div className="flex justify-between mb-1">
                        <label
                          htmlFor="auth-password"
                          className="text-[11px] font-bold uppercase tracking-wider"
                        >
                          Password
                        </label>
                        {mode === "login" && (
                          <button
                            type="button"
                            onClick={() => switchMode("forgot_password")}
                            className="text-[11px] font-semibold text-[#7C3AED]"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B6880]" />
                        <input
                          {...register("password")}
                          id="auth-password"
                          type={showPassword ? "text" : "password"}
                          placeholder="Minimum 8 characters"
                          aria-invalid={Boolean(fieldErrors.password)}
                          className="block w-full pl-9 pr-10 py-3 bg-[#FAF9F6] border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((value) => !value)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B6880]"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                      {fieldErrors.password && <p role="alert" className="mt-1 text-xs text-red-600">{fieldErrors.password.message}</p>}
                    </div>
                  )}

                  {mode === "signup" && (
                    <div>
                      <label
                        htmlFor="confirm-password"
                        className="block text-[11px] font-bold uppercase tracking-wider mb-1"
                      >
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B6880]" />
                        <input
                          {...register("confirmPassword")}
                          id="confirm-password"
                          type={showPassword ? "text" : "password"}
                          placeholder="Re-enter password"
                          aria-invalid={Boolean(fieldErrors.confirmPassword)}
                          className="block w-full pl-9 pr-3 py-3 bg-[#FAF9F6] border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                        />
                      </div>
                      {fieldErrors.confirmPassword && <p role="alert" className="mt-1 text-xs text-red-600">{fieldErrors.confirmPassword.message}</p>}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !email.trim() || (mode !== "forgot_password" && !password)}
                    className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-xl text-sm font-bold text-white bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 shadow-lg"
                  >
                    {loading ? (
                      <>
                        <ButtonSpinner />
                        Please wait...
                      </>
                    ) : (
                      <>
                        {mode === "forgot_password"
                          ? "Send Password Reset Email"
                          : mode === "signup"
                            ? "Create Account"
                            : "Log in"}
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                  {mode === "forgot_password" && (
                    <button
                      type="button"
                      onClick={() => switchMode("login")}
                      className="w-full inline-flex justify-center items-center gap-1.5 text-xs font-semibold text-[#7C3AED]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Back to Log in
                    </button>
                  )}
                </form>
              )}

              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs text-[#6B6880]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#35D6ED]" />
                <span>
                  {mode === "login"
                    ? "Instant email & password login."
                    : "Email verification and passwords secured by Supabase Auth."}
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full border-t border-white/10 py-3 px-4 text-center text-xs text-[#F1EDFF]/60">
        <p>© 2026 GetMates. Good plans. Great people.</p>
      </footer>
    </div>
  );
}
