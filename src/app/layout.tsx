import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import InternationalizationProvider from "@/components/InternationalizationProvider";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "GetMates — Good plans. Great people.",
  description: "Find people to join activities and build shared experiences.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={cn("h-full antialiased", "font-sans", geist.variable)}>
      <body className="min-h-full flex flex-col">
        <Suspense fallback={children}>
          <InternationalizationProvider>{children}</InternationalizationProvider>
        </Suspense>
      </body>
    </html>
  );
}
