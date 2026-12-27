import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import DocumentLocale from "@/components/DocumentLocale";

export default async function InternationalizationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <DocumentLocale />
      {children}
    </NextIntlClientProvider>
  );
}
