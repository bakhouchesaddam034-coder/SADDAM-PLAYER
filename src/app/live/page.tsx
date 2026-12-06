"use client";
import Hls from "hls.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, channelStreamUrl, fmtTime, type Category, type Channel, type EpgProgramme, type FavItem, type HistItem } from "@/lib/api";
import { useApp } from "@/lib/appctx";
import { useI18n } from "@/lib/i18n";
import { Badge, ChannelLogo, EmptyState, Icon, KeyHelpBar, LiveDot, QualBadge, Spinner } from "@/components/ui";
import Player from "@/components/Player";

type Row = { id: number; name: string; icon: string; quality: string; url: string; ch?: Channel };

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
  const [showPanels, setShowPanels] = useState(true);
  const [showInfo, setShowInfo] = useState(true);
  const [favMenu, setFavMenu] = useState(false);
  const [full, setFull] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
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

  // background preview player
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
    if (exists) await api.favRemove("channel", itemId, list);
    else await api.favAdd({ itemType: "channel", itemId, listName: list, name: sel.name, meta: { icon: sel.icon, quality: sel.quality, url: sel.url, subId: sel.ch?.subId || activeSub?.id || 0 } });
    reloadFavs();
  };

  const zap = (dir: 1 | -1) => {
    if (!sel || !rows.length) return;
    const idx = rows.findIndex((r) => r.id === sel.id && r.name === sel.name);
    select(rows[(idx + dir + rows.length) % rows.length]);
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
    <div className="relative h-screen overflow-hidden bg-black">
      {/* full-bleed background stream */}
      <video ref={videoRef} className="absolute inset-0 h-full w-full bg-black object-contain" playsInline onPlaying={() => setPv("playing")} onError={() => setPv("error")} />
      {!sel && <div className="sp-stars absolute inset-0 bg-gradient-to-br from-[#101c30] to-[#05080f]" />}
      {sel && pv === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50"><Spinner size={40} /></div>
      )}
      {sel && pv === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 p-6 text-center">
          <Icon name="alert" size={34} className="text-rose-400" />
          <p className="max-w-md text-sm text-white/75">{t("streamError")}</p>
          <button type="button" data-nav onClick={() => select(sel)} className="focus-ring rounded-xl bg-[var(--accent)] px-5 py-2 text-sm font-black text-black">{t("retry")}</button>
        </div>
      )}

      {/* floating controls when panels hidden */}
      {!showPanels && (
        <div className="absolute inset-x-0 top-0 flex items-center gap-2 bg-gradient-to-b from-black/70 to-transparent p-3">
          <button type="button" data-nav onClick={() => setShowPanels(true)} className="focus-ring flex items-center gap-2 rounded-xl bg-black/50 px-3 py-2 text-sm font-bold backdrop-blur hover:bg-black/70">
            <Icon name="list" size={16} /> {t("categories")} / {t("allChannels")}
          </button>
          <span className="ms-auto" />
          <button type="button" data-nav onClick={() => setShowInfo((v) => !v)} className="focus-ring rounded-xl bg-black/50 p-2 backdrop-blur hover:bg-black/70" aria-label={t("epgGuide")}><Icon name="calendar" size={16} /></button>
          <button type="button" data-nav onClick={() => setFull(true)} className="focus-ring rounded-xl bg-black/50 p-2 backdrop-blur hover:bg-black/70" aria-label={t("fullscreen")}><Icon name="expand" size={16} /></button>
        </div>
      )}

      {/* translucent overlay columns (reference layout) */}
      {showPanels && (
        <div className="absolute inset-0 flex">
          {/* categories */}
          <div className="hidden w-[248px] shrink-0 flex-col border-e border-white/10 bg-[#0a1322]/70 backdrop-blur-md lg:flex">
            <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2.5">
              <Icon name="grid" size={14} className="text-[var(--accent)]" />
              <span className="text-[11px] font-black uppercase tracking-wider text-[var(--accent)]">{t("categories")}</span>
              <span className="ms-auto text-xs font-bold text-white/60">{cats.length}</span>
            </div>
            <div className="p-2.5">
              <div className="flex items-center gap-2 rounded-full border border-[var(--accent)]/50 bg-black/40 px-3 py-1.5">
                <Icon name="search" size={14} className="text-[var(--accent)]" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchChannels")} className="w-full bg-transparent text-xs outline-none placeholder:text-white/35" data-nav />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-2 pb-3">
              <button type="button" data-nav onClick={() => setSelCat("all")} className={`focus-ring flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-bold ${selCat === "all" ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-white/80 hover:bg-white/5"}`}>
                <span>{t("allChannels")}</span>
                <span className="text-xs text-white/45">{total}</span>
              </button>
              <p className="mt-3 flex items-center gap-1.5 px-3 text-[10px] font-black uppercase tracking-wider text-[var(--accent)]">
                <Icon name="heart" size={11} filled /> {t("myFavorites")}
              </p>
              {[{ key: "fav", label: t("myFavorites") }, { key: "fav1", label: t("fav1") }, { key: "fav2", label: t("fav2") }].map((f) => (
                <button key={f.key} type="button" data-nav onClick={() => setSelCat(f.key)} className={`focus-ring flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-sm ${selCat === f.key ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-white/75 hover:bg-white/5"}`}>
                  <span className="flex items-center gap-2"><Icon name="heart" size={12} filled={selCat === f.key} /> {f.label}</span>
                  <span className="text-xs text-white/40">{favCount(f.key === "fav" ? "main" : f.key)}</span>
                </button>
              ))}
              <button type="button" data-nav onClick={() => setSelCat("hist")} className={`focus-ring flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-sm ${selCat === "hist" ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-white/75 hover:bg-white/5"}`}>
                <span className="flex items-center gap-2"><Icon name="history" size={12} /> {t("channelHistory")}</span>
                <span className="text-xs text-white/40">{histCount}</span>
              </button>
              {cats.map((c) => (
                <button key={c.id} type="button" data-nav onClick={() => setSelCat(String(c.id))} className={`focus-ring flex w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-start text-[13px] ${selCat === String(c.id) ? "bg-[var(--accent-soft)] font-bold text-[var(--accent)]" : "text-white/75 hover:bg-white/5"}`}>
                  <span className="truncate">{c.name}</span>
                  <span className="shrink-0 text-[10px] text-white/40">{c.count}</span>
                </button>
              ))}
            </div>
          </div>

          {/* channels */}
          <div className="flex w-full shrink-0 flex-col border-e border-white/10 bg-[#0a1322]/60 backdrop-blur-md lg:w-[330px]">
            <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2.5">
              <button type="button" data-nav onClick={() => setCatsOpen(true)} className="focus-ring rounded-lg bg-white/10 p-1.5 text-white/85 hover:bg-white/20 lg:hidden" aria-label={t("categories")}>
                <Icon name="grid" size={14} />
              </button>
              <Icon name="tv" size={14} className="text-[var(--accent)]" />
              <span className="truncate text-[11px] font-black uppercase tracking-wider text-[var(--accent)]">
                {selCat === "all" ? t("allChannels") : selCat === "hist" ? t("channelHistory") : selCat.startsWith("fav") ? t("myFavorites") : cats.find((c) => String(c.id) === selCat)?.name || t("categories")}
              </span>
              <span className="text-xs font-bold text-white/60">{rows.length}</span>
              <span className="ms-auto" />
              <button type="button" data-nav onClick={() => setShowPanels(false)} className="focus-ring rounded-full bg-white/10 p-1.5 text-white/80 hover:bg-white/20" aria-label={t("close")}>
                <Icon name="x" size={14} />
              </button>
            </div>
            <div className="lg:hidden">
              <select data-nav value={selCat} onChange={(e) => setSelCat(e.target.value)} className="focus-ring m-2 w-[calc(100%-16px)] rounded-lg border border-white/15 bg-[#0e1a2e]/80 px-2 py-1.5 text-xs">
                <option value="all">{t("allChannels")}</option>
                <option value="fav">{t("myFavorites")}</option>
                <option value="fav1">{t("fav1")}</option>
                <option value="fav2">{t("fav2")}</option>
                <option value="hist">{t("channelHistory")}</option>
                {cats.map((c) => (<option key={c.id} value={String(c.id)}>{c.name}</option>))}
              </select>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              {loading ? (
                <div className="flex justify-center p-8"><Spinner /></div>
              ) : rows.length === 0 ? (
                <p className="p-6 text-center text-sm text-white/50">{t("noResults")}</p>
              ) : (
                rows.map((r) => {
                  const active = sel?.id === r.id && sel?.name === r.name;
                  return (
                    <button key={`${r.id}-${r.name}`} type="button" data-nav onClick={() => select(r)} className={`focus-ring mb-1 flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-start transition-colors ${active ? "border-white/40 bg-white/25" : "border-transparent hover:bg-white/10"}`}>
                      <ChannelLogo src={r.icon} name={r.name} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className="mb-0.5 flex items-center gap-1.5">
                          <QualBadge q={r.quality} />
                          {active && <Badge tone="pink">{t("live")}</Badge>}
                        </span>
                        <span className={`block truncate text-[13px] font-bold ${active ? "text-white" : "text-white/85"}`}>{r.name}</span>
                      </span>
                      {active ? <Icon name="play" size={18} filled className="text-white" /> : <Icon name="chevR" size={14} className="text-white/40" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* right zone: video visible + overlays */}
          <div className="relative hidden min-w-0 flex-1 md:block">
            <div className="absolute top-3 end-3 flex gap-2">
              <button type="button" data-nav onClick={() => setShowInfo((v) => !v)} className={`focus-ring rounded-xl p-2 backdrop-blur ${showInfo ? "bg-[var(--accent)] text-black" : "bg-black/50 text-white/85 hover:bg-black/70"}`} aria-label={t("epgGuide")}>
                <Icon name="calendar" size={16} />
              </button>
              <button type="button" data-nav onClick={() => zap(-1)} className="focus-ring rounded-xl bg-black/50 p-2 text-white/85 backdrop-blur hover:bg-black/70" aria-label={t("prev")}><Icon name="prev" size={15} filled /></button>
              <button type="button" data-nav onClick={() => zap(1)} className="focus-ring rounded-xl bg-black/50 p-2 text-white/85 backdrop-blur hover:bg-black/70" aria-label={t("next")}><Icon name="next" size={15} filled /></button>
              <button type="button" data-nav onClick={() => setFull(true)} className="focus-ring rounded-xl bg-black/50 p-2 text-white/85 backdrop-blur hover:bg-black/70" aria-label={t("fullscreen")}><Icon name="expand" size={15} /></button>
            </div>

            {/* bottom now-playing pill (reference style) */}
            {sel && (
              <div className="absolute bottom-4 end-4 start-4 flex items-center gap-3 rounded-2xl border border-white/15 bg-black/55 px-3 py-2.5 backdrop-blur-md">
                <ChannelLogo src={sel.icon} name={sel.name} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black">{sel.name}</p>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/15">
                    <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: epg?.now ? `${Math.max(2, Math.min(100, ((nowSec - epg.now.start) / (epg.now.end - epg.now.start)) * 100))}%` : "100%" }} />
                  </div>
                </div>
                <Badge tone="pink"><LiveDot /> {t("live")}</Badge>
                {epg?.now && <span className="hidden max-w-[220px] truncate text-xs text-white/70 lg:block">{epg.now.title}</span>}
              </div>
            )}

            {/* EPG / favorites drawer */}
            {showInfo && (
              <div className="absolute inset-y-0 end-0 w-[330px] space-y-2.5 overflow-y-auto border-s border-white/10 bg-[#0a1322]/75 p-3 backdrop-blur-md">
                {sel && (
                  <div className="relative">
                    <button type="button" data-nav onClick={() => toggleFav("main")} className={`focus-ring flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-bold ${isFav ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-white/20 bg-white/5 text-white/85 hover:bg-white/10"}`}>
                      <Icon name="heart" size={15} filled={isFav} /> <span className="truncate">{isFav ? t("removeFav") : t("addFav")}: {sel.name}</span>
                    </button>
                    <button type="button" data-nav onClick={() => setFavMenu((v) => !v)} className="focus-ring absolute end-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-white/60 hover:bg-white/10" aria-label={t("moveFav")}>
                      <Icon name="chevD" size={14} />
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
                <div className="rounded-xl border border-white/10 bg-white/[0.05] p-3">
                  {epg?.now ? (
                    <>
                      <p className="text-[10px] font-black uppercase tracking-wider text-[var(--accent)]">{t("nowPlaying")}</p>
                      <p className="mt-1 text-sm font-bold">{epg.now.title}</p>
                      <p className="text-[11px] text-white/55">{fmtTime(epg.now.start, lang)} — {fmtTime(epg.now.end, lang)}</p>
                      {epg.now.description && <p className="mt-1.5 line-clamp-3 text-[11px] text-white/60">{epg.now.description}</p>}
                    </>
                  ) : (
                    <p className="text-xs text-white/50">{sel ? t("noEpg") : t("epgGuide")}</p>
                  )}
                </div>
                {epg?.next && (
                  <div className="rounded-xl border border-white/10 bg-white/[0.05] p-3">
                    <p className="text-[10px] font-black uppercase tracking-wider text-cyan-300">{t("nextProgram")}</p>
                    <p className="mt-1 text-sm font-bold">{epg.next.title}</p>
                    <p className="text-[11px] text-white/55">{fmtTime(epg.next.start, lang)} — {fmtTime(epg.next.end, lang)}</p>
                  </div>
                )}
                {!!epg?.list?.length && (
                  <div className="grid grid-cols-2 gap-2">
                    {epg.list.slice(0, 6).map((p) => (
                      <div key={p.id} className="rounded-xl border border-white/10 bg-white/[0.05] p-2.5">
                        <p className="text-[11px] font-black text-[var(--accent)]">{fmtTime(p.start, lang)}</p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] font-bold text-white/85">{p.title}</p>
                        {p.category && <p className="mt-1 truncate text-[9px] uppercase tracking-wide text-white/40">{p.category}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* mobile categories drawer */}
      {catsOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label={t("close")} onClick={() => setCatsOpen(false)} className="absolute inset-0 bg-black/65" />
          <div className="absolute inset-y-0 start-0 flex w-[280px] flex-col overflow-y-auto border-e border-white/10 bg-[#0a1322]/95 p-2 backdrop-blur-md">
            <div className="mb-2 flex items-center gap-2 px-2">
              <Icon name="grid" size={14} className="text-[var(--accent)]" />
              <span className="text-[11px] font-black uppercase tracking-wider text-[var(--accent)]">{t("categories")}</span>
              <span className="ms-auto" />
              <button type="button" data-nav onClick={() => setCatsOpen(false)} className="focus-ring rounded-lg bg-white/10 p-1.5" aria-label={t("close")}><Icon name="x" size={13} /></button>
            </div>
            <button type="button" data-nav onClick={() => { setSelCat("all"); setCatsOpen(false); }} className={`focus-ring mb-1 rounded-lg px-3 py-2 text-start text-sm font-bold ${selCat === "all" ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-white/80"}`}>{t("allChannels")} ({total})</button>
            {[{ key: "fav", label: t("myFavorites") }, { key: "fav1", label: t("fav1") }, { key: "fav2", label: t("fav2") }, { key: "hist", label: t("channelHistory") }].map((f) => (
              <button key={f.key} type="button" data-nav onClick={() => { setSelCat(f.key); setCatsOpen(false); }} className={`focus-ring mb-1 rounded-lg px-3 py-2 text-start text-sm ${selCat === f.key ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-white/75"}`}>{f.label}</button>
            ))}
            {cats.map((c) => (
              <button key={c.id} type="button" data-nav onClick={() => { setSelCat(String(c.id)); setCatsOpen(false); }} className={`focus-ring mb-1 flex items-center justify-between rounded-lg px-3 py-2 text-start text-[13px] ${selCat === String(c.id) ? "bg-[var(--accent-soft)] font-bold text-[var(--accent)]" : "text-white/75"}`}>
                <span className="truncate">{c.name}</span>
                <span className="text-[10px] text-white/40">{c.count}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {settings?.keyHelp && <KeyHelpBar />}

      {full && sel && (
        <Player open title={sel.name} url={sel.url} kind="live" icon={sel.icon} onClose={() => setFull(false)} onPrev={() => zap(-1)} onNext={() => zap(1)} />
      )}
    </div>
  );
}
