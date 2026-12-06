"use client";
import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { Icon, Logo } from "./ui";

export function useInstallPrompt() {
  const [evt, setEvt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setEvt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  const install = useCallback(async () => {
    if (!evt) return false;
    evt.prompt();
    const res = await evt.userChoice.catch(() => null);
    setEvt(null);
    return res?.outcome === "accepted";
  }, [evt]);
  return { canInstall: !!evt && !installed, install, installed };
}

export default function InstallPrompt() {
  const { t } = useI18n();
  const { canInstall, install } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(false);
  if (!canInstall || dismissed) return null;
  return (
    <div className="fixed inset-x-0 bottom-4 z-[70] flex justify-center px-4">
      <div className="flex w-full max-w-md items-center gap-3 rounded-2xl border border-[var(--accent)]/50 bg-[#0d1728]/95 p-3 shadow-2xl backdrop-blur">
        <Logo size={40} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black text-[var(--accent)]">{t("installApp")}</p>
          <p className="text-[11px] text-white/55">{t("installHint")}</p>
        </div>
        <button type="button" data-nav onClick={() => install()} className="focus-ring shrink-0 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-black text-black hover:brightness-110">
          {t("add")}
        </button>
        <button type="button" data-nav onClick={() => setDismissed(true)} className="focus-ring shrink-0 rounded-lg p-1.5 text-white/50 hover:text-white" aria-label={t("close")}>
          <Icon name="x" size={15} />
        </button>
      </div>
    </div>
  );
}
