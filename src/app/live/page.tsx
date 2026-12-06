"use client";
import Hls from "hls.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, channelStreamUrl, fmtTime, type Category, type Channel, type EpgProgramme, type FavItem, type HistItem } from "@/lib/api";
import { useApp } from "@/lib/appctx";
import { useI18n } from "@/lib/i18n";
import { Badge, ChannelLogo, EmptyState, Icon, KeyHelpBar, LiveDot, QualBadge, Spinner } from "@/components/ui";
import Player from "@/components/Player";

type Row = { id: number; name: string; icon: string; quality: string; url: string; ch?: Channel; resume?: number };

export default function LivePage() {
  const { t, lang } = useI18n();
  const { activeSub, settings } = useApp();
  const [cats, setCats] = useState<Category[]>([]);
  const [selCat, setSelCat] = useState<string>("all");
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Row | null>(null);
  const [favs, setFavs] = useState<FavItem[]>([]);
  const [hist, setHist] = useState<HistItem[]>([]);
  const [epg, setEpg] = useState<{ now: EpgProgramme | null; next: EpgProgramme | null; list: EpgProgramme[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [pv, setPv] = useState<"loading" | "playing" | "error">("loading");
  const [full, setFull] = useState(false);
  const [favMenu, setFavMenu] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  const reloadFavs = useCallback(() => api.favs().then((r) => setFavs(r.items)).catch(() => {}), []);
  const reloadHist = useCallback(() => api.history().then((r) => setHist(r.items)).catch(() => {}), []);

  useEffect(() => {
    if (!activeSub) return;
    api.categories("live").then((r) => setCats(r.items)).catch(() => {});
    reloadFavs();
    reloadHist();
  }, [activeSub?.id, reloadFavs, reloadHist]);

  useEffect(() => {
    if (!activeSub) return;
    setLoading(true);
    let cancelled = false;
    (async () => {
      try {
        if (selCat === "all" || !isNaN(Number(selCat))) {
          const r = await api.channels({ kind: "live", cat: selCat === "all" ? "all" : Number(selCat), q, limit: 1500 });
          if (cancelled) return;
          setRows(r.items.map((ch) => ({ id: ch.id, name: ch.name, icon: ch.icon, quality: ch.quality, url: channelStreamUrl(activeSub, ch), ch })));
          setTotal(r.total);
        } else if (selCat.startsWith("fav")) {
          const list = selCat === "fav" ? "main" : selCat;
          const r = await api.favs({ list, type: "channel" });
          if (cancelled) return;
          const items = r.items.filter((f) => f.name.toLowerCase().includes(q.toLowerCase()));
          setRows(items.map((f) => ({ id: f.itemId, name: f.name, icon: f.meta?.icon || "", quality: f.meta?.quality || "", url: f.meta?.url || "" })));
          setTotal(items.length);
        } else if (selCat === "hist") {
          const r = await api.history("channel");
          if (cancelled) return;
          const items = r.items.filter((f) => f.name.toLowerCase().includes(q.toLowerCase()));
          setRows(items.map((h) => ({ id: h.itemId, name: h.name, icon: h.poster, quality: "", url: h.streamUrl })));
          setTotal(items.length);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeSub?.id, selCat, q]);

  // preview player
  useEffect(() => {
    if (!sel || !sel.url) return;
    const video = videoRef.current;
    if (!video) return;
    setPv("loading");
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    video.removeAttribute("src");
    video.load();
    let proxiedOnce = false;
    const attach = (useProxy: boolean) => {
      const url = useProxy ? `/api/proxy?url=${encodeURIComponent(sel.url)}` : sel.url;
      if (Hls.isSupported()) {
        const hls = new Hls({ enableWorker: true, fragLoadingMaxRetry: 4 });
        hlsRef.current = hls;
        hls.loadSource(url);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => video.play().catch(() => {}));
        hls.on(Hls.Events.ERROR, (_e, d) => {
          if (!d.fatal) return;
          if (!useProxy && !proxiedOnce) {
            proxiedOnce = true;
            hls.destroy();
            attach(true);
            return;
          }
          if (settings?.autoRetry !== false && d.type === Hls.ErrorTypes.NETWORK_ERROR) {
            window.setTimeout(() => hls.startLoad(), 1500);
            return;
          }
          setPv("error");
        });
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = url;
        video.play().catch(() => {});
      } else {
        video.src = url;
        video.play().catch(() => {});
      }
    };
    attach(settings?.proxyMode === "always");
    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel?.id, sel?.url]);

  useEffect(() => {
    if (!sel?.ch) {
      setEpg(null);
      return;
    }
    api.epg(sel.ch.id).then(setEpg).catch(() => setEpg(null));
  }, [sel?.ch?.id]);

  const select = (row: Row) => {
    setSel(row);
    if (row.ch) api.histSave({ itemType: "channel", itemId: row.ch.id, subId: row.ch.subId, name: row.ch.name, poster: row.ch.icon, streamUrl: row.url });
    else api.histSave({ itemType: "channel", itemId: row.id, name: row.name, poster: row.icon, streamUrl: row.url });
  };

  const isFav = useMemo(() => (sel ? favs.some((f) => f.itemType === "channel" && f.itemId === (sel.ch?.id || sel.id) && f.listName === "main") : false), [favs, sel]);

  const toggleFav = async (list = "main") => {
    if (!sel) return;
    const itemId = sel.ch?.id || sel.id;
    const exists = favs.some((f) => f.itemType === "channel" && f.itemId === itemId && f.listName === list);
    if (exists) {
      await api.favRemove("channel", itemId, list);
    } else {
      await api.favAdd({ itemType: "channel", itemId, listName: list, name: sel.name, meta: { icon: sel.icon, quality: sel.quality, url: sel.url, subId: sel.ch?.subId || activeSub?.id || 0 } });
    }
    reloadFavs();
  };

  const zap = (dir: 1 | -1) => {
    if (!sel || !rows.length) return;
    const idx = rows.findIndex((r) => r.id === sel.id && r.name === sel.name);
    const nextIdx = (idx + dir + rows.length) % rows.length;
    select(rows[nextIdx]);
  };

  const favCount = (list: string) => favs.filter((f) => f.listName === list && f.itemType === "channel").length;
  const histCount = hist.filter((h) => h.itemType === "channel").length;
  const nowSec = Math.floor(Date.now() / 1000);

  if (!activeSub) {
    return (
      <div className="p-6">
        <EmptyState icon="link" title={t("noSubs")} action={<a data-nav href="/settings" className="focus-ring rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-black text-black">{t("addSubscription")}</a>} />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-0px)] md:h-screen">
      {/* column 1 : categories */}
      <div className="hidden w-[240px] shrink-0 flex-col border-e border-white/10 bg-[var(--panel2)] lg:flex">
        <div className="p-3">
          <div className="flex items-center gap-2 rounded-xl border border-[var(--accent)]/50 bg-black/30 px-3 py-2">
            <Icon name="search" size={16} className="text-[var(--accent)]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchChannels")} className="w-full bg-transparent text-sm outline-none placeholder:text-white/35" data-nav />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-4">
          <button type="button" data-nav onClick={() => setSelCat("all")} className={`focus-ring flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-bold ${selCat === "all" ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-white/80 hover:bg-white/5"}`}>
            <span>{t("allChannels")}</span>
            <span className="text-xs text-white/45">{total}</span>
          </button>
          <p className="mt-3 flex items-center gap-1.5 px-3 text-[11px] font-black uppercase tracking-wider text-[var(--accent)]">
            <Icon name="heart" size={12} filled /> {t("myFavorites")}
          </p>
          {[
            { key: "fav", label: t("myFavorites") },
            { key: "fav1", label: t("fav1") },
            { key: "fav2", label: t("fav2") },
          ].map((f) => (
            <button key={f.key} type="button" data-nav onClick={() => setSelCat(f.key)} className={`focus-ring flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm ${selCat === f.key ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-white/75 hover:bg-white/5"}`}>
              <span className="flex items-center gap-2"><Icon name="heart" size={13} filled={selCat === f.key} /> {f.label}</span>
              <span className="text-xs text-white/40">{favCount(f.key === "fav" ? "main" : f.key)}</span>
            </button>
          ))}
          <button type="button" data-nav onClick={() => setSelCat("hist")} className={`focus-ring flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm ${selCat === "hist" ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-white/75 hover:bg-white/5"}`}>
            <span className="flex items-center gap-2"><Icon name="history" size={13} /> {t("channelHistory")}</span>
            <span className="text-xs text-white/40">{histCount}</span>
          </button>
          <p className="mt-4 px-3 text-[11px] font-black uppercase tracking-wider text-[var(--accent)]">{t("categories")}</p>
          {cats.map((c) => (
            <button key={c.id} type="button" data-nav onClick={() => setSelCat(String(c.id))} className={`focus-ring flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-start text-sm ${selCat === String(c.id) ? "bg-[var(--accent-soft)] font-bold text-[var(--accent)]" : "text-white/75 hover:bg-white/5"}`}>
              <span className="truncate">{c.name}</span>
              <span className="shrink-0 text-xs text-white/40">{c.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* column 2 : channels */}
      <div className="flex w-full shrink-0 flex-col border-e border-white/10 bg-[var(--panel)]/60 lg:w-[320px]">
        <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2.5">
          <Icon name="tv" size={16} className="text-[var(--accent)]" />
          <h1 className="truncate text-sm font-black">{selCat === "all" ? t("allChannels") : selCat === "hist" ? t("channelHistory") : selCat.startsWith("fav") ? t("myFavorites") : cats.find((c) => String(c.id) === selCat)?.name || t("categories")}</h1>
          <span className="ms-auto text-xs text-white/45">{rows.length}</span>
        </div>
        <div className="lg:hidden">
          <div className="flex items-center gap-2 px-3 py-2">
            <select data-nav value={selCat} onChange={(e) => setSelCat(e.target.value)} className="focus-ring w-full rounded-lg border border-white/15 bg-[#0e1a2e] px-2 py-1.5 text-xs">
              <option value="all">{t("allChannels")}</option>
              <option value="fav">{t("myFavorites")}</option>
              <option value="fav1">{t("fav1")}</option>
              <option value="fav2">{t("fav2")}</option>
              <option value="hist">{t("channelHistory")}</option>
              {cats.map((c) => (
                <option key={c.id} value={String(c.id)}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {loading ? (
            <div className="flex justify-center p-8"><Spinner /></div>
          ) : rows.length === 0 ? (
            <p className="p-6 text-center text-sm text-white/45">{t("noResults")}</p>
          ) : (
            rows.map((r) => {
              const active = sel?.id === r.id && sel?.name === r.name;
              return (
                <button key={`${r.id}-${r.name}`} type="button" data-nav onClick={() => select(r)} className={`focus-ring mb-1 flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-start transition-colors ${active ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-transparent hover:bg-white/5"}`}>
                  <ChannelLogo src={r.icon} name={r.name} size={38} />
                  <span className="min-w-0 flex-1">
                    <span className="mb-0.5 flex items-center gap-1.5">
                      <QualBadge q={r.quality} />
                      {active && <LiveDot />}
                    </span>
                    <span className={`block truncate text-[13px] font-bold ${active ? "text-[var(--accent)]" : "text-white/85"}`}>{r.name}</span>
                  </span>
                  {active && <Icon name="play" size={16} filled className="text-[var(--accent)]" />}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* column 3 : preview + EPG */}
      <div className="hidden min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-4 md:flex">
        <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-black">
          <video ref={videoRef} className="h-full w-full object-contain" playsInline onPlaying={() => setPv("playing")} onError={() => setPv("error")} />
          {!sel && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/50">
              <Icon name="tv" size={40} />
              <p className="text-sm">{t("allChannels")}</p>
            </div>
          )}
          {sel && pv === "loading" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60"><Spinner size={36} /></div>
          )}
          {sel && pv === "error" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/80 p-4 text-center">
              <Icon name="alert" size={30} className="text-rose-400" />
              <p className="text-xs text-white/70">{t("streamError")}</p>
              <button type="button" data-nav onClick={() => select(sel)} className="focus-ring rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-black text-black">{t("retry")}</button>
            </div>
          )}
          {sel && (
            <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/90 to-transparent px-3 py-2">
              <Badge tone="pink"><LiveDot /> {t("live")}</Badge>
              <span className="min-w-0 flex-1 truncate text-xs font-bold">{sel.name}</span>
              <button type="button" data-nav onClick={() => zap(-1)} className="focus-ring rounded-lg bg-white/10 p-1.5 hover:bg-white/20" aria-label={t("prev")}><Icon name="prev" size={14} filled /></button>
              <button type="button" data-nav onClick={() => zap(1)} className="focus-ring rounded-lg bg-white/10 p-1.5 hover:bg-white/20" aria-label={t("next")}><Icon name="next" size={14} filled /></button>
              <button type="button" data-nav onClick={() => setFull(true)} className="focus-ring rounded-lg bg-white/10 p-1.5 hover:bg-white/20" aria-label={t("fullscreen")}><Icon name="expand" size={14} /></button>
            </div>
          )}
        </div>

        {sel && (
          <div className="relative">
            <button type="button" data-nav onClick={() => toggleFav("main")} className={`focus-ring flex w-full items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold ${isFav ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-white/15 bg-white/5 text-white/85 hover:bg-white/10"}`}>
              <Icon name="heart" size={16} filled={isFav} /> {isFav ? t("removeFav") : t("addFav")}: {sel.name}
              <span className="ms-auto" onClick={(e) => { e.stopPropagation(); setFavMenu((v) => !v); }}>
                <Icon name="chevD" size={14} />
              </span>
            </button>
            {favMenu && (
              <div className="absolute inset-x-0 top-full z-20 mt-1 rounded-xl border border-white/15 bg-[#0c1524] p-1 shadow-xl">
                {["main", "fav1", "fav2"].map((l) => (
                  <button key={l} type="button" data-nav onClick={() => { toggleFav(l); setFavMenu(false); }} className="block w-full rounded-lg px-3 py-1.5 text-start text-xs hover:bg-white/10">
                    {l === "main" ? t("mainList") : l === "fav1" ? t("fav1") : t("fav2")}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
          {epg?.now ? (
            <>
              <p className="text-[11px] font-black uppercase tracking-wider text-[var(--accent)]">{t("nowPlaying")}</p>
              <p className="mt-1 text-base font-bold">{epg.now.title}</p>
              <p className="text-xs text-white/55">{fmtTime(epg.now.start, lang)} — {fmtTime(epg.now.end, lang)}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.max(0, Math.min(100, ((nowSec - epg.now.start) / (epg.now.end - epg.now.start)) * 100))}%` }} />
              </div>
              {epg.now.description && <p className="mt-2 line-clamp-3 text-xs text-white/60">{epg.now.description}</p>}
            </>
          ) : (
            <p className="text-sm text-white/50">{sel ? t("noEpg") : t("epgGuide")}</p>
          )}
        </div>

        {epg?.next && (
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <p className="text-[11px] font-black uppercase tracking-wider text-cyan-300">{t("nextProgram")}</p>
            <p className="mt-1 text-sm font-bold">{epg.next.title}</p>
            <p className="text-xs text-white/55">{fmtTime(epg.next.start, lang)} — {fmtTime(epg.next.end, lang)}</p>
          </div>
        )}

        {!!epg?.list?.length && (
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-white/70"><Icon name="calendar" size={12} /> {t("epgGuide")}</p>
            <div className="grid grid-cols-2 gap-2">
              {epg.list.slice(0, 6).map((p) => (
                <div key={p.id} className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                  <p className="text-xs font-black text-[var(--accent)]">{fmtTime(p.start, lang)}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs font-bold text-white/85">{p.title}</p>
                  {p.category && <p className="mt-1 truncate text-[10px] uppercase tracking-wide text-white/40">{p.category}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {settings?.keyHelp && <KeyHelpBar />}

      {full && sel && (
        <Player
          open
          title={sel.name}
          url={sel.url}
          kind="live"
          icon={sel.icon}
          onClose={() => setFull(false)}
          onPrev={() => zap(-1)}
          onNext={() => zap(1)}
        />
      )}
    </div>
  );
}
