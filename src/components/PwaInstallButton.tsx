"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function PwaInstallButton() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", handleInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  async function install() {
    if (!installPrompt) return;
    setError("");
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
      setInstallPrompt(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not install GetMates.");
    }
  }

  if (installed) {
    return <p role="status" className="text-sm font-semibold text-emerald-700">GetMates is installed on this device.</p>;
  }

  if (!installPrompt) {
    return (
      <p className="max-w-md text-sm text-[#6b6880]">
        Use your browser’s menu and choose “Install app” or “Add to Home Screen” when available.
      </p>
    );
  }

  return (
    <div>
      <Button
        type="button"
        onClick={() => void install()}
        className="rounded-xl bg-[#7c3aed] text-white hover:bg-[#6d28d9]"
      >
        <Download aria-hidden="true" />
        Install GetMates
      </Button>
      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
