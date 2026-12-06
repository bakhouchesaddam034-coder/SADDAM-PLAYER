"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, type Settings, type Sub } from "./api";

type SettingsCtx = {
  settings: Settings | null;
  subs: Sub[];
  activeSub: Sub | null;
  refreshSubs: () => Promise<void>;
  update: (patch: Partial<Settings>) => Promise<void>;
  setSubs: (s: Sub[]) => void;
};

const Ctx = createContext<SettingsCtx>({
  settings: null,
  subs: [],
  activeSub: null,
  refreshSubs: async () => {},
  update: async () => {},
  setSubs: () => {},
});

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [subs, setSubs] = useState<Sub[]>([]);

  const refreshSubs = useCallback(async () => {
    try {
      const r = await api.subs();
      setSubs(r.items);
    } catch {
      /* offline */
    }
  }, []);

  useEffect(() => {
    api.settings().then((r) => setSettings(r.item)).catch(() => null);
    refreshSubs();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, [refreshSubs]);

  useEffect(() => {
    if (settings) document.documentElement.setAttribute("data-theme", settings.theme);
  }, [settings]);

  const update = useCallback(async (patch: Partial<Settings>) => {
    setSettings((s) => (s ? { ...s, ...patch } : s));
    try {
      const r = await api.saveSettings(patch);
      if (r?.item) setSettings(r.item);
    } catch {
      /* keep local */
    }
  }, []);

  const value = useMemo<SettingsCtx>(
    () => ({ settings, subs, activeSub: subs.find((s) => s.isActive) || subs[0] || null, refreshSubs, update, setSubs }),
    [settings, subs, refreshSubs, update]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  return useContext(Ctx);
}

// ---- TV remote / spatial keyboard navigation ----
export function useSpatialNav(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const keys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
      if (!keys.includes(e.key)) return;
      const target = e.target as HTMLElement;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      const els = Array.from(document.querySelectorAll<HTMLElement>("[data-nav]")).filter((el) => {
        const r = el.getBoundingClientRect();
        const st = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && st.visibility !== "hidden" && !el.hasAttribute("disabled");
      });
      if (!els.length) return;
      const cur = document.activeElement as HTMLElement | null;
      const curRect = cur && els.includes(cur) ? cur.getBoundingClientRect() : null;
      if (!curRect) {
        els[0].focus();
        e.preventDefault();
        return;
      }
      const cx = curRect.left + curRect.width / 2;
      const cy = curRect.top + curRect.height / 2;
      let best: HTMLElement | null = null;
      let bestScore = Infinity;
      for (const el of els) {
        if (el === cur) continue;
        const r = el.getBoundingClientRect();
        const ex = r.left + r.width / 2;
        const ey = r.top + r.height / 2;
        const dx = ex - cx;
        const dy = ey - cy;
        let primary = 0;
        let secondary = 0;
        if (e.key === "ArrowRight") {
          if (dx <= 8) continue;
          primary = dx;
          secondary = Math.abs(dy);
        } else if (e.key === "ArrowLeft") {
          if (dx >= -8) continue;
          primary = -dx;
          secondary = Math.abs(dy);
        } else if (e.key === "ArrowDown") {
          if (dy <= 8) continue;
          primary = dy;
          secondary = Math.abs(dx);
        } else {
          if (dy >= -8) continue;
          primary = -dy;
          secondary = Math.abs(dx);
        }
        const score = primary + secondary * 2.5;
        if (score < bestScore) {
          bestScore = score;
          best = el;
        }
      }
      if (best) {
        best.focus({ preventScroll: true });
        best.scrollIntoView({ block: "nearest", inline: "nearest" });
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
