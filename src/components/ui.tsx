"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n";

const PATHS: Record<string, ReactNode> = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M10 21v-6h4v6" /></>,
  tv: <><rect x="2.5" y="7" width="19" height="13" rx="2" /><path d="m8 3 4 4 4-4" /><path d="M10 11.5v5l4.5-2.5z" /></>,
  film: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" /></>,
  series: <><path d="M4 8h16v12H4z" /><path d="m4 8 2-4h4l1.5 4" /><path d="m11.5 8 1.5-4h4l2 4" /><path d="m10.5 12v4l3.5-2z" /></>,
  catchup: <><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" /><path d="M3.5 4v4h4" /><path d="M12 8v4.5l3 1.8" /></>,
  radio: <><rect x="3" y="9" width="18" height="11" rx="2" /><path d="m7 9 10-5" /><circle cx="8.5" cy="14.5" r="2.5" /><path d="M14 12.5h4M14 16h4" /></>,
  download: <><path d="M12 3v11" /><path d="m7.5 10.5 4.5 4 4.5-4" /><path d="M4 19h16" /></>,
  heart: <path d="M12 20.5s-7.5-4.6-9.3-9A5.2 5.2 0 0 1 12 6.6a5.2 5.2 0 0 1 9.3 4.9c-1.8 4.4-9.3 9-9.3 9z" />,
  history: <><path d="M3.5 12a8.5 8.5 0 1 1 2.6 6.1" /><path d="M3.5 20v-4h4" /><path d="M12 7.5V12l3 1.8" /></>,
  settings: <><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" /></>,
  play: <path d="M8 5.5v13l11-6.5z" />,
  pause: <><path d="M9 5v14M15 5v14" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  x: <path d="m6 6 12 12M18 6 6 18" />,
  chevL: <path d="m14.5 5.5-7 6.5 7 6.5" />,
  chevR: <path d="m9.5 5.5 7 6.5-7 6.5" />,
  chevU: <path d="m5.5 14.5 6.5-7 6.5 7" />,
  chevD: <path d="m5.5 9.5 6.5 7 6.5-7" />,
  star: <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.7l5.9-.8z" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" /><path d="M12 18v3" /></>,
  expand: <><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></>,
  volume: <><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" /><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /></>,
  volumeX: <><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" /><path d="m16 9.5 5 5M21 9.5l-5 5" /></>,
  cc: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M10.5 10a2.5 2.5 0 1 0 0 4M17 10a2.5 2.5 0 1 0 0 4" /></>,
  trash: <><path d="M4.5 6.5h15" /><path d="M9 6.5V4h6v2.5" /><path d="M6.5 6.5 7.5 20h9l1-13.5" /><path d="M10 10v6M14 10v6" /></>,
  edit: <><path d="M4 20h4L20 8l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></>,
  refresh: <><path d="M20 12a8 8 0 1 1-2.4-5.7" /><path d="M20 4v4.5h-4.5" /></>,
  link: <><path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5" /><path d="M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="9.5" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></>,
  globe: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.4 3.8 5.3 3.8 8.5s-1.3 6.1-3.8 8.5c-2.5-2.4-3.8-5.3-3.8-8.5s1.3-6.1 3.8-8.5z" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  alert: <><path d="M12 4 2.8 19.5h18.4z" /><path d="M12 10v4.5M12 17.2v.3" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5M12 7.8v.3" /></>,
  next: <><path d="m6 5 9 7-9 7z" /><path d="M18 5v14" /></>,
  prev: <><path d="m18 5-9 7 9 7z" /><path d="M6 5v14" /></>,
  grid: <><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.5 2" /></>,
  wifi: <><path d="M2.5 9a14 14 0 0 1 19 0" /><path d="M5.5 12.5a9.5 9.5 0 0 1 13 0" /><path d="M8.8 16a5 5 0 0 1 6.4 0" /><path d="M12 19.5v.2" /></>,
  shield: <><path d="M12 3 5 6v6c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6z" /><path d="m9 12 2.2 2.2L15.5 10" /></>,
  dice: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M9 9h.2M15 9h.2M12 12h.2M9 15h.2M15 15h.2" /></>,
  list: <><path d="M8 6h12M8 12h12M8 18h12" /><path d="M4 6h.2M4 12h.2M4 18h.2" /></>,
  power: <><path d="M12 3v8" /><path d="M6.3 6.5a8 8 0 1 0 11.4 0" /></>,
};

export function Icon({ name, size = 20, className = "", filled = false }: { name: string; size?: number; className?: string; filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 0.6 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS[name] || PATHS.info}
    </svg>
  );
}

export function Logo({ size = 64, word = false }: { size?: number; word?: boolean }) {
  return (
    <span className="inline-flex flex-col items-center gap-1 select-none">
      <svg width={size} height={size} viewBox="0 0 96 96" aria-label="SADDAM PLAYER">
        <defs>
          <linearGradient id="spGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffe9a3" />
            <stop offset="0.45" stopColor="#f7c81e" />
            <stop offset="1" stopColor="#b07d00" />
          </linearGradient>
          <radialGradient id="spDisc" cx="0.35" cy="0.3" r="1">
            <stop offset="0" stopColor="#2b2b2b" />
            <stop offset="1" stopColor="#0a0a0a" />
          </radialGradient>
        </defs>
        <circle cx="48" cy="48" r="44" fill="url(#spGold)" />
        <circle cx="48" cy="48" r="37" fill="url(#spDisc)" />
        <path d="M38 30 L70 48 L38 66 Z" fill="none" stroke="url(#spGold)" strokeWidth="4.5" strokeLinejoin="round" />
        <path d="M45 39 L58 48 L45 57 Z" fill="url(#spGold)" />
        <path d="M33 70 h18 M37 76 h14" stroke="url(#spGold)" strokeWidth="4" strokeLinecap="round" />
      </svg>
      {word && (
        <span className="font-black tracking-[0.18em] text-transparent bg-clip-text bg-gradient-to-b from-[#ffe9a3] via-[#f7c81e] to-[#c98f00] leading-none" style={{ fontSize: size * 0.22 }}>
          SADDAM PLAYER
        </span>
      )}
    </span>
  );
}

export function Badge({ children, tone = "gold", className = "" }: { children: ReactNode; tone?: "gold" | "cyan" | "pink" | "gray" | "green"; className?: string }) {
  const tones: Record<string, string> = {
    gold: "bg-[#f7c81e]/15 text-[#ffd75e] border-[#f7c81e]/50",
    cyan: "bg-cyan-400/10 text-cyan-300 border-cyan-400/40",
    pink: "bg-pink-500/15 text-pink-300 border-pink-500/50",
    gray: "bg-white/10 text-white/70 border-white/20",
    green: "bg-emerald-400/10 text-emerald-300 border-emerald-400/40",
  };
  return <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${tones[tone]} ${className}`}>{children}</span>;
}

export function QualBadge({ q }: { q: string }) {
  if (!q) return null;
  const tone = q === "4K" ? "gold" : q === "FHD" ? "cyan" : q === "HD" ? "green" : "gray";
  return <Badge tone={tone as any}>{q}</Badge>;
}

export function LiveDot() {
  return <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" /></span>;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      data-nav
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-13 shrink-0 rounded-full border transition-colors focus-ring ${checked ? "border-[var(--accent)] bg-[var(--accent)]/40" : "border-white/20 bg-white/10"}`}
      style={{ width: 52 }}
    >
      <span className={`absolute top-0.5 h-5.5 w-5.5 rounded-full transition-all ${checked ? "bg-[var(--accent)]" : "bg-white/60"}`} style={{ height: 22, width: 22, insetInlineStart: checked ? 27 : 3 }} />
    </button>
  );
}

export function Select({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label?: string }) {
  return (
    <select
      data-nav
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="focus-ring rounded-lg border border-white/15 bg-[#0e1a2e] px-3 py-2 text-sm text-white/90 outline-none"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} className="bg-[#0e1a2e]">
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Spinner({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="animate-spin text-[var(--accent)]" aria-label="loading">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" fill="none" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function EmptyState({ icon = "info", title, desc, action }: { icon?: string; title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-6 py-12 text-center">
      <span className="rounded-full border border-white/10 bg-white/5 p-4 text-white/50"><Icon name={icon} size={30} /></span>
      <p className="text-base font-bold text-white/85">{title}</p>
      {desc && <p className="max-w-md text-sm text-white/50">{desc}</p>}
      {action}
    </div>
  );
}

export function ChannelLogo({ src, name, size = 40 }: { src: string; name: string; size?: number }) {
  const [err, setErr] = useState(false);
  return (
    <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-white/[0.06]" style={{ width: size, height: size }}>
      {src && !err ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" onError={() => setErr(true)} className="h-full w-full object-contain p-1" />
      ) : (
        <span className="text-[11px] font-black text-white/60">{(name || "?").slice(0, 2).toUpperCase()}</span>
      )}
    </span>
  );
}

export function PosterCard({ title, poster, rating, quality, onClick, progress, badge }: { title: string; poster: string; rating?: string; quality?: string; onClick: () => void; progress?: number; badge?: string }) {
  const [err, setErr] = useState(false);
  return (
    <button
      type="button"
      data-nav
      onClick={onClick}
      className="focus-ring group relative w-[132px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/[0.05] text-start transition-transform hover:scale-[1.03] sm:w-[150px]"
      title={title}
    >
      <span className="block aspect-[2/3] w-full overflow-hidden bg-gradient-to-br from-[#12203a] to-[#0a1322]">
        {poster && !err ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt="" loading="lazy" onError={() => setErr(true)} className="h-full w-full object-cover transition-transform group-hover:scale-105" />
        ) : (
          <span className="flex h-full w-full items-center justify-center p-3 text-center text-xs font-bold text-white/60">{title}</span>
        )}
      </span>
      {rating && (
        <span className="absolute top-1.5 start-1.5 flex items-center gap-0.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
          <Icon name="star" size={10} filled /> {rating}
        </span>
      )}
      {(quality || badge) && (
        <span className="absolute top-1.5 end-1.5">
          <Badge tone={quality === "4K" ? "gold" : "cyan"}>{quality || badge}</Badge>
        </span>
      )}
      {typeof progress === "number" && progress > 0 && (
        <span className="absolute inset-x-0 bottom-0 h-1 bg-black/60">
          <span className="block h-full bg-[var(--accent)]" style={{ width: `${Math.min(100, progress)}%` }} />
        </span>
      )}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-2 pb-1.5 pt-6 text-[11px] font-semibold leading-tight text-white/90 line-clamp-2">{title}</span>
    </button>
  );
}

export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div ref={ref} className={`max-h-[88vh] w-full overflow-y-auto rounded-2xl border border-white/10 bg-[#0d1728] shadow-2xl ${wide ? "max-w-4xl" : "max-w-xl"}`} onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#0d1728]/95 px-5 py-3 backdrop-blur">
          <h3 className="text-base font-extrabold text-[var(--accent)]">{title}</h3>
          <button type="button" data-nav onClick={onClose} className="focus-ring rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white" aria-label="close">
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function KeyHelpBar() {
  const { t } = useI18n();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 hidden flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-white/10 bg-black/80 px-4 py-2 text-[11px] text-white/70 backdrop-blur md:flex">
      <span className="flex items-center gap-1"><kbd className="rounded border border-white/25 bg-white/10 px-1.5">←</kbd><kbd className="rounded border border-white/25 bg-white/10 px-1.5">→</kbd> {t("keyCats")} / {t("keyItems")}</span>
      <span className="flex items-center gap-1"><kbd className="rounded border border-white/25 bg-white/10 px-1.5">OK</kbd> {t("keyOpen")}</span>
      <span className="flex items-center gap-1"><kbd className="rounded border border-white/25 bg-white/10 px-1.5">⏎</kbd> {t("play")}</span>
      <span className="flex items-center gap-1"><kbd className="rounded border border-white/25 bg-white/10 px-1.5">Esc</kbd> {t("keyBack")}</span>
    </div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-2 flex items-center gap-2 text-sm font-black uppercase tracking-wider text-white/85">
      <span className="h-4 w-1 rounded-full bg-[var(--accent)]" />
      {children}
    </h2>
  );
}
