"use client";

import { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useDialogs } from "@/components/ui/DialogProvider";

/**
 * "Download the app" — installs ImpactOS as a standalone app on this device.
 *
 * Chromium fires `beforeinstallprompt` once the page qualifies; the event is
 * held and replayed on the click. Where no prompt is offered (iOS Safari,
 * Firefox, or a browser that has not met its installability rules) the click
 * explains the two manual gestures instead of doing nothing.
 */
export default function InstallAppButton({ className = "" }) {
  const { t } = useI18n();
  const { alert } = useDialogs();
  const [promptEvent, setPromptEvent] = useState(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (event) => {
      // Keep the event: the browser only lets us prompt in reaction to a click.
      event.preventDefault();
      setPromptEvent(event);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleClick = useCallback(async () => {
    // Read at click time: the display mode can change while the page is open.
    const standalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.navigator.standalone === true;
    if (installed || standalone) {
      await alert({ message: t("rootMisc.landing.install.installed") });
      return;
    }

    if (promptEvent) {
      await promptEvent.prompt?.();
      const choice = await promptEvent.userChoice?.catch?.(() => null);
      if (choice?.outcome === "accepted") setInstalled(true);
      setPromptEvent(null);
      return;
    }

    await alert({
      title: t("rootMisc.landing.install.guideTitle"),
      message: t("rootMisc.landing.install.guide"),
    });
  }, [alert, installed, promptEvent, t]);

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`group inline-flex items-center gap-2.5 rounded-2xl border border-divider/60 bg-surface-1 px-7 py-3.5 text-[11px] font-black uppercase tracking-[0.18em] text-[var(--text-primary)] transition-all hover:-translate-y-0.5 hover:border-brand-orange/40 hover:bg-surface-2 active:translate-y-0 ${className}`}
    >
      <Download className="h-3.5 w-3.5 text-[var(--brand-orange)]" aria-hidden="true" />
      {t("rootMisc.landing.install.button")}
    </button>
  );
}
