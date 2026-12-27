"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";

export default function LocaleSwitcher() {
  const locale = useLocale();
  const t = useTranslations("Navigation");
  const router = useRouter();
  const [error, setError] = useState("");

  async function changeLocale(nextLocale: string) {
    setError("");
    try {
      const response = await fetch("/api/locale", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locale: nextLocale }),
      });

      if (!response.ok) {
        setError("Could not change language. Please try again.");
        return;
      }

      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not change language.");
    }
  }

  return (
    <label className="flex items-center gap-2 text-sm text-[#6b6880]">
      <Languages aria-hidden="true" className="size-4" />
      <span className="sr-only">{t("language")}</span>
      <select
        aria-label={t("language")}
        value={locale}
        onChange={(event) => void changeLocale(event.target.value)}
        className="rounded-lg border border-[#ece9f4] bg-white px-2.5 py-2 text-sm text-[#17152b] outline-none focus-visible:ring-2 focus-visible:ring-[#7c3aed]"
      >
        <option value="en">{t("english")}</option>
        <option value="hi">{t("hindi")}</option>
      </select>
      {error && <span role="alert" className="text-xs text-red-600">{error}</span>}
    </label>
  );
}
