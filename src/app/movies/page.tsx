"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type Category, type FavItem, type HistItem, type Vod } from "@/lib/api";
import { useApp } from "@/lib/appctx";
import { useI18n } from "@/lib/i18n";
import { Badge, EmptyState, Icon, KeyHelpBar, Modal, PosterCard, Select, Spinner } from "@/components/ui";
import Player from "@/components/Player";

const PROVIDERS = [
  { key: "netflix", label: "Netflix" },
  { key: "amazon", label: "Amazon" },
  { key: "disney", label: "Disney" },
  { key: "apple", label: "Apple" },
  { key: "hbo", label: "HBO" },
];

export default function MoviesPage() {
  const { t } = useI18n();
  const { activeSub, settings } = useApp();
  const [cats, setCats] = useState<Category[]>([]);
  const [selCat, setSelCat] = useState<string>("all");
  const [items, setItems] = useState<Vod[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("newest");
  const [provider, setProvider] = useState("");
  const [year, setYear] = useState("");
  const [country, setCountry] = useState("");
  const [facets, setFacets] = useState<{ years: string[]; countries: string[] }>({ years: [], countries: [] });
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Vod | null>(null);
  const [detailInfo, setDetailInfo] = useState<any>(null);
  const [playing, setPlaying] = useState<{ title: string; url: string; poster?: string; itemId: number; resume: number } | null>(null);
  const [favs, setFavs] = useState<FavItem[]>([]);
  const [hist, setHist] = useState<HistItem[]>([]);
  const [listening, setListening] = useState(false);
  const limit = 60;

  const reloadFavs = useCallback(() => api.favs({ type: "movie" }).then((r) => setFavs(r.items)).catch(() => {}), []);
  useEffect(() => {
    if (!activeSub) return;
    api.categories("movie").then((r) => setCats(r.items)).catch(() => {});
    reloadFavs();
    api.history("movie").then((r) => setHist(r.items)).catch(() => {});
  }, [activeSub?.id, reloadFavs]);

  useEffect(() => {
    if (!activeSub) return;
    setLoading(true);
    setOffset(0);
    let cancelled = false;
    (async () => {
      try {
        if (selCat === "cont" || selCat === "fav1" || selCat === "fav2") {
          setItems([]);
          setTotal(0);
          return;
        }
        const r = await api.vod({ kind: "movie", cat: selCat, q, sort, provider, year, country, limit, offset: 0 });
        if (cancelled) return;
        setItems(r.items);
        setTotal(r.total);
        setFacets(r.facets || { years: [], countries: [] });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeSub?.id, selCat, q, sort, provider, year, country]);

  const loadMore = async () => {
    const next = offset + limit;
    const r = await api.vod({ kind: "movie", cat: selCat, q, sort, provider, year, country, limit, offset: next });
    setItems((prev) => [...prev, ...r.items]);
    setOffset(next);
  };

  const openDetail = async (m: Vod) => {
    setDetail(m);
    setDetailInfo(null);
    const info = await api.vodInfo(m.id).catch(() => null);
    setDetailInfo(info);
  };

  const play = (m: Vod, resume = 0) => {
    const url = detailInfo?.streamUrl || m.streamUrl;
    if (!url) {
      api.vodInfo(m.id).then((i) => setPlaying({ title: m.name, url: i.streamUrl, poster: m.poster, itemId: m.id, resume })).catch(() => {});
      return;
    }
    setPlaying({ title: m.name, url, poster: m.poster, itemId: m.id, resume });
  };

  const toggleFav = async (m: Vod) => {
    const exists = favs.some((f) => f.itemId === m.id && f.listName === "main");
    if (exists) await api.favRemove("movie", m.id);
    else await api.favAdd({ itemType: "movie", itemId: m.id, name: m.name, meta: { poster: m.poster, rating: m.rating, year: m.year, subId: m.subId } });
    reloadFavs();
  };

  const queueDownload = async (m: Vod) => {
    const info = detailInfo?.streamUrl ? detailInfo : await api.vodInfo(m.id).catch(() => null);
    const url = info?.streamUrl || m.streamUrl;
    if (!url) return;
    await api.dlAdd({ subId: m.subId, vodId: m.id, name: m.name, poster: m.poster, url });
    setDetail(null);
  };

  const voiceSearch = () => {
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      alert(t("voiceUnavailable"));
      return;
    }
    const rec = new SR();
    rec.lang = useLangSpeech();
    rec.onresult = (e: any) => setQ(String(e.results[0][0].transcript || ""));
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    setListening(true);
    rec.start();
  };
  const useLangSpeech = () => {
    const l = document.documentElement.lang;
    return l === "ar" ? "ar-DZ" : l === "fr" ? "fr-FR" : "en-US";
  };

  const favIds = useMemo(() => new Set(favs.filter((f) => f.listName === "main").map((f) => f.itemId)), [favs]);
  const histMap = useMemo(() => {
    const m = new Map<number, HistItem>();
    hist.forEach((h) => m.set(h.itemId, h));
    return m;
  }, [hist]);

  const listItems: Vod[] = useMemo(() => {
    if (selCat === "cont") return hist.filter((h) => h.positionSec > 0).map((h) => ({ id: h.itemId, name: h.name, poster: h.poster, rating: "", year: "", kind: "movie", subId: h.subId, categoryId: null, xtreamId: "", backdrop: "", genre: "", country: "", plot: "", container: "", addedAt: "", streamUrl: h.streamUrl }));
    if (selCat === "fav1" || selCat === "fav2") {
      const list = favs.filter((f) => f.listName === selCat);
      return list.map((f) => ({ id: f.itemId, name: f.name, poster: f.meta?.poster || "", rating: f.meta?.rating || "", year: f.meta?.year || "", kind: "movie", subId: f.meta?.subId || 0, categoryId: null, xtreamId: "", backdrop: "", genre: "", country: "", plot: "", container: "", addedAt: "", streamUrl: "" }));
    }
    return items;
  }, [selCat, hist, favs, items]);

  if (!activeSub) {
    return <div className="p-6"><EmptyState icon="link" title={t("noSubs")} action={<a data-nav href="/settings" className="focus-ring rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-black text-black">{t("addSubscription")}</a>} /></div>;
  }

  return (
    <div className="flex min-h-screen">
      {/* inner sidebar */}
      <div className="hidden w-[230px] shrink-0 flex-col border-e border-white/10 bg-[var(--panel2)] lg:flex">
        <p className="px-4 pt-4 pb-2 text-[11px] font-black uppercase tracking-wider text-[var(--accent)]">MES LISTES</p>
        {[
          { key: "all", label: t("allMovies"), icon: "grid" },
          { key: "cont", label: t("continueWatching"), icon: "play" },
          { key: "fav1", label: t("fav1"), icon: "heart" },
          { key: "fav2", label: t("fav2"), icon: "heart" },
        ].map((l) => (
          <button key={l.key} type="button" data-nav onClick={() => setSelCat(l.key)} className={`focus-ring mx-2 mb-1 flex items-center gap-2 rounded-lg px-3 py-2.5 text-start text-sm font-bold ${selCat === l.key ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-white/75 hover:bg-white/5"}`}>
            <Icon name={l.icon} size={16} filled={l.key !== "all" && selCat === l.key} /> {l.label}
          </button>
        ))}
        <p className="px-4 pt-3 pb-2 text-[11px] font-black uppercase tracking-wider text-[var(--accent)]">{t("categories")}</p>
        <div className="flex-1 overflow-y-auto px-2 pb-4">
          {cats.map((c) => (
            <button key={c.id} type="button" data-nav onClick={() => setSelCat(String(c.id))} className={`focus-ring flex w-full items-center justify-between rounded-lg px-3 py-2 text-start text-[13px] ${selCat === String(c.id) ? "bg-[var(--accent-soft)] font-bold text-[var(--accent)]" : "text-white/70 hover:bg-white/5"}`}>
              <span className="truncate">{c.name}</span>
              <span className="text-[10px] text-white/35">{c.count}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="min-w-0 flex-1 p-4 md:p-6">
        {/* top bar */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-black">
            {selCat === "all" ? t("allMovies") : selCat === "cont" ? t("continueWatching") : selCat === "fav1" ? t("fav1") : selCat === "fav2" ? t("fav2") : cats.find((c) => String(c.id) === selCat)?.name} <span className="text-sm font-bold text-white/45">({selCat === "cont" || selCat.startsWith("fav") ? listItems.length : total})</span>
          </h1>
          <Select value={sort} onChange={setSort} label={t("rating")} options={[{ value: "newest", label: t("sortNewest") }, { value: "year", label: t("sortYear") }, { value: "rating", label: t("sortRating") }, { value: "name", label: t("sortName") }]} />
          <div className="ms-auto flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-[var(--accent)]/50 bg-black/30 px-3 py-2">
              <Icon name="search" size={15} className="text-[var(--accent)]" />
              <input data-nav value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchMovies")} className="w-36 bg-transparent text-sm outline-none placeholder:text-white/35 sm:w-56" />
            </div>
            <button type="button" data-nav onClick={voiceSearch} title={t("voiceSearch")} aria-label={t("voiceSearch")} className={`focus-ring rounded-full border p-2.5 ${listening ? "border-rose-400 bg-rose-500/20 text-rose-300" : "border-[var(--accent)]/50 bg-black/30 text-[var(--accent)] hover:bg-black/50"}`}>
              <Icon name="mic" size={16} />
            </button>
          </div>
        </div>

        {/* mobile category select */}
        <div className="mb-3 lg:hidden">
          <Select value={selCat} onChange={setSelCat} label={t("categories")} options={[{ value: "all", label: t("allMovies") }, { value: "cont", label: t("continueWatching") }, { value: "fav1", label: t("fav1") }, { value: "fav2", label: t("fav2") }, ...cats.map((c) => ({ value: String(c.id), label: c.name }))]} />
        </div>

        {/* provider chips */}
        <div className="mb-5 flex items-center gap-3 overflow-x-auto pb-2">
          <button type="button" data-nav onClick={() => { setProvider(""); setYear(""); setCountry(""); }} className={`focus-ring flex shrink-0 flex-col items-center gap-1 ${!provider && !year && !country ? "" : "opacity-60"}`}>
            <span className={`flex h-14 w-14 items-center justify-center rounded-full border-2 ${!provider && !year && !country ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-white/20 bg-white/5"}`}><Icon name="grid" size={22} /></span>
            <span className="text-[10px] font-bold text-white/70">{t("allProviders")}</span>
          </button>
          <div className="relative flex shrink-0 flex-col items-center gap-1">
            <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/20 bg-white/5"><Icon name="calendar" size={22} /></span>
            <select data-nav value={year} onChange={(e) => setYear(e.target.value)} className="focus-ring absolute inset-0 opacity-0" aria-label={t("byYear")}>
              <option value="">{t("byYear")}</option>
              {facets.years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <span className="text-[10px] font-bold text-white/70">{year || t("byYear")}</span>
          </div>
          <div className="relative flex shrink-0 flex-col items-center gap-1">
            <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/20 bg-white/5"><Icon name="globe" size={22} /></span>
            <select data-nav value={country} onChange={(e) => setCountry(e.target.value)} className="focus-ring absolute inset-0 opacity-0" aria-label={t("byCountry")}>
              <option value="">{t("byCountry")}</option>
              {facets.countries.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <span className="max-w-[64px] truncate text-[10px] font-bold text-white/70">{country || t("byCountry")}</span>
          </div>
          {PROVIDERS.map((p) => (
            <button key={p.key} type="button" data-nav onClick={() => setProvider(provider === p.key ? "" : p.key)} className="focus-ring flex shrink-0 flex-col items-center gap-1" title={t("providerNote")}>
              <span className={`flex h-14 w-14 items-center justify-center rounded-full border-2 text-[10px] font-black ${provider === p.key ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-white/20 bg-white text-[#111]"}`}>{p.label.slice(0, 3).toUpperCase()}</span>
              <span className="text-[10px] font-bold text-white/70">{p.label}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center p-16"><Spinner size={34} /></div>
        ) : listItems.length === 0 ? (
          <EmptyState icon="film" title={t("noResults")} desc={provider ? t("providerNote") : undefined} />
        ) : (
          <>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
              {listItems.map((m) => {
                const h = histMap.get(m.id);
                return (
                  <div key={`${m.id}-${m.name}`} className="relative">
                    <PosterCard title={m.name} poster={m.poster} rating={m.rating} quality={/4k/i.test(m.name) ? "4K" : undefined} progress={h && h.durationSec ? (h.positionSec / h.durationSec) * 100 : 0} onClick={() => openDetail(m)} />
                    {favIds.has(m.id) && <span className="pointer-events-none absolute top-8 start-1.5 text-[var(--accent)]"><Icon name="heart" size={14} filled /></span>}
                  </div>
                );
              })}
            </div>
            <div className="mt-5 flex items-center justify-center gap-3">
              <span className="text-xs text-white/45">{Math.min(offset + limit, total) || listItems.length} / {total || listItems.length}</span>
              {selCat !== "cont" && !selCat.startsWith("fav") && offset + limit < total && (
                <button type="button" data-nav onClick={loadMore} className="focus-ring rounded-xl border border-white/20 bg-white/5 px-5 py-2 text-sm font-bold hover:bg-white/10">{t("next")} ↓</button>
              )}
            </div>
          </>
        )}
      </div>

      {settings?.keyHelp && <KeyHelpBar />}

      {/* detail modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.name || ""} wide>
        {detail && (
          <div className="grid gap-5 md:grid-cols-[220px_1fr]">
            <div>
              {detail.poster ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={detail.poster} alt={detail.name} className="w-full rounded-xl border border-white/10" />
              ) : (
                <div className="flex aspect-[2/3] items-center justify-center rounded-xl border border-white/10 bg-white/5"><Icon name="film" size={40} /></div>
              )}
            </div>
            <div>
              <div className="mb-3 flex flex-wrap gap-2">
                {detailInfo?.info?.rating && <Badge tone="gold"><Icon name="star" size={10} filled /> {detailInfo.info.rating}</Badge>}
                {(detailInfo?.info?.year || detail.year) && <Badge tone="gray">{detailInfo?.info?.year || detail.year}</Badge>}
                {detailInfo?.info?.country && <Badge tone="cyan"><Icon name="globe" size={10} /> {detailInfo.info.country}</Badge>}
                {detailInfo?.info?.duration && <Badge tone="gray">{detailInfo.info.duration} {t("minutes")}</Badge>}
              </div>
              {(detailInfo?.info?.plot || detail.plot) && <p className="mb-3 max-h-40 overflow-y-auto text-sm leading-relaxed text-white/75">{detailInfo?.info?.plot || detail.plot}</p>}
              {detailInfo?.info?.genre && <p className="mb-1 text-xs text-white/55"><b className="text-white/80">{t("genre")}:</b> {detailInfo.info.genre}</p>}
              {detailInfo?.info?.director && <p className="mb-1 text-xs text-white/55"><b className="text-white/80">{t("director")}:</b> {detailInfo.info.director}</p>}
              {detailInfo?.info?.cast && <p className="mb-3 line-clamp-2 text-xs text-white/55"><b className="text-white/80">{t("cast")}:</b> {detailInfo.info.cast}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" data-nav onClick={() => play(detail, histMap.get(detail.id)?.positionSec || 0)} className="focus-ring flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 font-black text-black hover:brightness-110">
                  <Icon name="play" size={16} filled /> {histMap.get(detail.id)?.positionSec ? t("resume") : t("play")}
                </button>
                <button type="button" data-nav onClick={() => toggleFav(detail)} className={`focus-ring flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold ${favIds.has(detail.id) ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-white/20 bg-white/5 hover:bg-white/10"}`}>
                  <Icon name="heart" size={15} filled={favIds.has(detail.id)} /> {favIds.has(detail.id) ? t("removeFav") : t("addFav")}
                </button>
                <button type="button" data-nav onClick={() => queueDownload(detail)} className="focus-ring flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-bold hover:bg-white/10">
                  <Icon name="download" size={15} /> {t("download")}
                </button>
              </div>
              <p className="mt-3 text-[11px] text-white/40">{t("downloadsNote")}</p>
            </div>
          </div>
        )}
      </Modal>

      {playing && (
        <Player
          open
          title={playing.title}
          url={playing.url}
          kind="vod"
          poster={playing.poster}
          resumeSec={playing.resume}
          onClose={() => setPlaying(null)}
          onProgress={(p, d) => api.histSave({ itemType: "movie", itemId: playing.itemId, name: playing.title, poster: playing.poster || "", streamUrl: playing.url, positionSec: Math.round(p), durationSec: Math.round(d) })}
        />
      )}
    </div>
  );
}
