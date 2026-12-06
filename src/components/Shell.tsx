"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useI18n, type DictKey } from "@/lib/i18n";
import { useApp, useSpatialNav } from "@/lib/appctx";
import { Icon, Logo } from "./ui";
import Intro from "./Intro";
import InstallPrompt from "./InstallPrompt";

let introShownThisTab = false;

const NAV: { href: string; icon: string; key: DictKey }[] = [
  { href: "/search", icon: "search", key: "nav_search" },
  { href: "/", icon: "home", key: "nav_home" },
  { href: "/live", icon: "tv", key: "nav_live" },
  { href: "/movies", icon: "film", key: "nav_movies" },
  { href: "/series", icon: "series", key: "nav_series" },
  { href: "/catchup", icon: "catchup", key: "nav_catchup" },
  { href: "/radio", icon: "radio", key: "nav_radio" },
  { href: "/downloads", icon: "download", key: "nav_downloads" },
  { href: "/favorites", icon: "heart", key: "nav_favorites" },
  { href: "/history", icon: "history", key: "nav_history" },
  { href: "/settings", icon: "settings", key: "nav_settings" },
];

export default function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { t, lang, setLang } = useI18n();
  const { settings } = useApp();
  const [intro, setIntro] = useState(false);
  const [introResolved, setIntroResolved] = useState(true);
  useSpatialNav(true);

  // play the intro once per tab launch (like a real app splash), plus manual replay
  useEffect(() => {
    if (!introShownThisTab) setIntro(true);
    const onReplay = () => setIntro(true);
    window.addEventListener("sp-intro-replay", onReplay);
    return () => window.removeEventListener("sp-intro-replay", onReplay);
  }, []);

  useEffect(() => {
    if (settings && settings.lang && settings.lang !== lang) setLang(settings.lang as any);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.lang]);

  useEffect(() => {
    if (settings && !settings.introEnabled) setIntro(false);
  }, [settings]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <div className="min-h-screen bg-[var(--bg)] text-white">
      {intro && introResolved && (
        <Intro
          sound={settings?.soundEnabled !== false}
          onDone={() => {
            introShownThisTab = true;
            setIntro(false);
          }}
        />
      )}

      {/* TV / desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[92px] flex-col items-center gap-1 border-e border-white/10 bg-[var(--panel)]/80 py-3 backdrop-blur md:flex">
        <Link href="/" data-nav className="focus-ring mb-2 rounded-xl p-1" aria-label="SADDAM PLAYER">
          <Logo size={52} />
        </Link>
        <nav className="flex flex-1 flex-col items-center gap-1 overflow-y-auto pb-2">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              data-nav
              className={`focus-ring flex w-[74px] flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-bold transition-colors ${
                isActive(n.href) ? "bg-[var(--accent-soft)] text-[var(--accent)] shadow-[inset_0_0_0_1px_var(--accent)]" : "text-white/65 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon name={n.icon} size={22} />
              <span className="leading-tight">{t(n.key)}</span>
            </Link>
          ))}
        </nav>
        <span className="mt-1 text-[9px] font-black tracking-widest text-white/30">v1.0.0</span>
      </aside>

      {/* phone top bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[var(--panel)]/90 backdrop-blur md:hidden">
        <div className="flex items-center gap-2 px-3 py-2">
          <Logo size={34} />
          <span className="text-xs font-black tracking-widest text-[var(--accent)]">SADDAM PLAYER</span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              data-nav
              className={`focus-ring flex shrink-0 flex-col items-center gap-0.5 rounded-lg px-2.5 py-1.5 text-[9px] font-bold ${
                isActive(n.href) ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-white/60"
              }`}
            >
              <Icon name={n.icon} size={18} />
              {t(n.key)}
            </Link>
          ))}
        </nav>
      </header>

      <main className="md:ps-[92px]">{children}</main>
      <InstallPrompt />
    </div>
  );
}
