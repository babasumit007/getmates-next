import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";

import en from "@/messages/en.json";
import hi from "@/messages/hi.json";

export default getRequestConfig(async () => {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value === "hi" ? "hi" : "en";

  return {
    locale,
    messages: locale === "hi" ? hi : en,
  };
});
