"use client";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, type Category, type Episode, type FavItem, type HistItem, type Season, type Vod } from "@/lib/api";
import { useApp } from "@/lib/appctx";
import { useI18n } from "@/lib/i18n";
import { Badge, EmptyState, Icon, KeyHelpBar, Modal, PosterCard, Select, Spinner } from "@/components/ui";
import Player from "@/components/Player";

function SeriesInner() {
  const { t } = useI18n();
  const { activeSub, settings } = useApp();
  const params = useSearchParams();
  const [cats, setCats] = useState<Category[]>([]);
  const [selCat, setSelCat] = useState<string>("all");
  const [items, setItems] = useState<Vod[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("name");
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Vod | null>(null);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [seasonInfo, setSeasonInfo] = useState<any>(null);
  const [selSeason, setSelSeason] = useState(1);
  const [seasonsLoading, setSeasonsLoading] = useState(false);
  const [playing, setPlaying] = useState<{ title: string; url: string; poster?: string; itemId: number; resume: number; list: Episode[]; idx: number } | null>(null);
  const [favs, setFavs] = useState<FavItem[]>([]);
  const [hist, setHist] = useState<HistItem[]>([]);
  const limit = 60;

  const reloadFavs = useCallback(() => api.favs({ type: "series" }).then((r) => setFavs(r.items)).catch(() => {}), []);
  useEffect(() => {
    if (!activeSub) return;
    api.categories("series").then((r) => setCats(r.items)).catch(() => {});
    reloadFavs();
    api.history("episode").then((r) => setHist(r.items)).catch(() => {});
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
        const r = await api.vod({ kind: "series", cat: selCat, q, sort, limit, offset: 0 });
        if (cancelled) return;
        setItems(r.items);
        setTotal(r.total);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeSub?.id, selCat, q, sort]);

  const openDetail = async (s: Vod) => {
    setDetail(s);
    setSeasons([]);
    setSeasonInfo(null);
    setSeasonsLoading(true);
    const r = await api.seriesInfo(s.id).catch(() => null);
    setSeasonsLoading(false);
    if (r) {
      setSeasons(r.seasons || []);
      setSeasonInfo(r.info);
      setSelSeason(Number(r.seasons?.[0]?.season || 1));
    }
  };

  useEffect(() => {
    const openId = params.get("open");
    if (openId && activeSub) {
      api.vod({ kind: "series", q: "", limit: 1 }).then(() => {});
      // fetch the item directly via seriesInfo-backed lookup
      fetch(`/api/browse?type=seriesinfo&id=${openId}`)
        .then((r) => r.json())
        .then((r) => {
          if (r?.item) {
            setDetail(r.item);
            setSeasons(r.seasons || []);
            setSeasonInfo(r.info);
            setSelSeason(Number(r.seasons?.[0]?.season || 1));
          }
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, activeSub?.id]);

  const playEpisode = (ep: Episode, list: Episode[], idx: number, resume = 0) => {
    if (!detail) return;
    setPlaying({ title: `${detail.name} — S${selSeason}E${ep.num}`, url: ep.url, poster: ep.poster || detail.poster, itemId: Number(ep.id) || ep.num, resume, list, idx });
  };

  const toggleFav = async (s: Vod) => {
    const exists = favs.some((f) => f.itemId === s.id && f.listName === "main");
    if (exists) await api.favRemove("series", s.id);
    else await api.favAdd({ itemType: "series", itemId: s.id, name: s.name, meta: { poster: s.poster, rating: s.rating, year: s.year, subId: s.subId } });
    reloadFavs();
  };

  const favIds = useMemo(() => new Set(favs.filter((f) => f.listName === "main").map((f) => f.itemId)), [favs]);
  const histByEp = useMemo(() => {
    const m = new Map<number, HistItem>();
    hist.forEach((h) => m.set(h.itemId, h));
    return m;
  }, [hist]);

  const listItems: Vod[] = useMemo(() => {
    if (selCat === "cont") return hist.map((h) => ({ id: h.itemId, name: h.name, poster: h.poster, rating: "", year: "", kind: "series", subId: h.subId, categoryId: null, xtreamId: "", backdrop: "", genre: "", country: "", plot: "", container: "", addedAt: "", streamUrl: h.streamUrl }));
    if (selCat === "fav1" || selCat === "fav2") return favs.filter((f) => f.listName === selCat).map((f) => ({ id: f.itemId, name: f.name, poster: f.meta?.poster || "", rating: f.meta?.rating || "", year: f.meta?.year || "", kind: "series", subId: f.meta?.subId || 0, categoryId: null, xtreamId: "", backdrop: "", genre: "", country: "", plot: "", container: "", addedAt: "", streamUrl: "" }));
    return items;
  }, [selCat, hist, favs, items]);

  const loadMore = async () => {
    const next = offset + limit;
    const r = await api.vod({ kind: "series", cat: selCat, q, sort, limit, offset: next });
    setItems((prev) => [...prev, ...r.items]);
    setOffset(next);
  };

  if (!activeSub) {
    return <div className="p-6"><EmptyState icon="link" title={t("noSubs")} action={<a data-nav href="/settings" className="focus-ring rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-black text-black">{t("addSubscription")}</a>} /></div>;
  }

  const curSeason = seasons.find((s) => s.season === selSeason);

  return (
    <div className="flex min-h-screen">
      <div className="hidden w-[230px] shrink-0 flex-col border-e border-white/10 bg-[var(--panel2)] lg:flex">
        <p className="px-4 pt-4 pb-2 text-[11px] font-black uppercase tracking-wider text-[var(--accent)]">MES LISTES</p>
        {[
          { key: "all", label: t("allSeries"), icon: "grid" },
          { key: "cont", label: t("continueWatching"), icon: "play" },
          { key: "fav1", label: t("fav1"), icon: "heart" },
          { key: "fav2", label: t("fav2"), icon: "heart" },
        ].map((l) => (
          <button key={l.key} type="button" data-nav onClick={() => setSelCat(l.key)} className={`focus-ring mx-2 mb-1 flex items-center gap-2 rounded-lg px-3 py-2.5 text-start text-sm font-bold ${selCat === l.key ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-white/75 hover:bg-white/5"}`}>
            <Icon name={l.icon} size={16} /> {l.label}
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
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-black">
            {selCat === "all" ? t("allSeries") : selCat === "cont" ? t("continueWatching") : selCat === "fav1" ? t("fav1") : selCat === "fav2" ? t("fav2") : cats.find((c) => String(c.id) === selCat)?.name} <span className="text-sm font-bold text-white/45">({selCat === "cont" || selCat.startsWith("fav") ? listItems.length : total})</span>
          </h1>
          <Select value={sort} onChange={setSort} label="sort" options={[{ value: "name", label: t("sortName") }, { value: "year", label: t("sortYear") }, { value: "rating", label: t("sortRating") }, { value: "newest", label: t("sortNewest") }]} />
          <div className="ms-auto flex items-center gap-2 rounded-xl border border-[var(--accent)]/50 bg-black/30 px-3 py-2">
            <Icon name="search" size={15} className="text-[var(--accent)]" />
            <input data-nav value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPlaceholder")} className="w-36 bg-transparent text-sm outline-none placeholder:text-white/35 sm:w-56" />
          </div>
        </div>
        <div className="mb-3 lg:hidden">
          <Select value={selCat} onChange={setSelCat} label={t("categories")} options={[{ value: "all", label: t("allSeries") }, { value: "cont", label: t("continueWatching") }, { value: "fav1", label: t("fav1") }, { value: "fav2", label: t("fav2") }, ...cats.map((c) => ({ value: String(c.id), label: c.name }))]} />
        </div>

        {loading ? (
          <div className="flex justify-center p-16"><Spinner size={34} /></div>
        ) : listItems.length === 0 ? (
          <EmptyState icon="series" title={t("noResults")} />
        ) : (
          <>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
              {listItems.map((s) => (
                <div key={`${s.id}-${s.name}`} className="relative">
                  <PosterCard title={s.name} poster={s.poster} rating={s.rating} onClick={() => openDetail(s)} />
                  {favIds.has(s.id) && <span className="pointer-events-none absolute top-8 start-1.5 text-[var(--accent)]"><Icon name="heart" size={14} filled /></span>}
                </div>
              ))}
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

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.name || ""} wide>
        {detail && (
          <div className="grid gap-5 md:grid-cols-[200px_1fr]">
            <div>
              {detail.poster ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={detail.poster} alt={detail.name} className="w-full rounded-xl border border-white/10" />
              ) : (
                <div className="flex aspect-[2/3] items-center justify-center rounded-xl border border-white/10 bg-white/5"><Icon name="series" size={40} /></div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {detail.rating && <Badge tone="gold"><Icon name="star" size={10} filled /> {detail.rating}</Badge>}
                {detail.year && <Badge tone="gray">{detail.year}</Badge>}
              </div>
              <button type="button" data-nav onClick={() => toggleFav(detail)} className={`focus-ring mt-3 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold ${favIds.has(detail.id) ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-white/20 bg-white/5 hover:bg-white/10"}`}>
                <Icon name="heart" size={15} filled={favIds.has(detail.id)} /> {favIds.has(detail.id) ? t("removeFav") : t("addFav")}
              </button>
            </div>
            <div>
              {(seasonInfo?.plot || detail.plot) && <p className="mb-3 max-h-32 overflow-y-auto text-sm leading-relaxed text-white/75">{seasonInfo?.plot || detail.plot}</p>}
              {seasonInfo?.genre && <p className="mb-2 text-xs text-white/55"><b className="text-white/80">{t("genre")}:</b> {seasonInfo.genre}</p>}
              {seasonsLoading ? (
                <div className="flex justify-center p-8"><Spinner /></div>
              ) : seasons.length === 0 ? (
                <p className="text-sm text-white/50">{t("notSupported")}</p>
              ) : (
                <>
                  <div className="mb-3 flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-[var(--accent)]">{t("seasons")}</span>
                    <Select value={String(selSeason)} onChange={(v) => setSelSeason(Number(v))} label={t("seasons")} options={seasons.map((s) => ({ value: String(s.season), label: `${t("season")} ${s.season}` }))} />
                  </div>
                  <div className="max-h-[46vh] space-y-1.5 overflow-y-auto pe-1">
                    {(curSeason?.episodes || []).map((ep, idx) => {
                      const h = histByEp.get(Number(ep.id) || ep.num);
                      return (
                        <div key={ep.id} className={`flex items-center gap-3 rounded-xl border p-2.5 ${h ? "border-[var(--accent)]/60 bg-[var(--accent-soft)]" : "border-white/10 bg-white/[0.04]"}`}>
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-black/40 text-xs font-black text-[var(--accent)]">{ep.num}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-white/90">{ep.title}</p>
                            {ep.plot && <p className="line-clamp-1 text-[11px] text-white/50">{ep.plot}</p>}
                          </div>
                          {h && h.positionSec > 0 && <Badge tone="gold">{Math.round((h.positionSec / Math.max(1, h.durationSec)) * 100)}%</Badge>}
                          <button type="button" data-nav onClick={() => playEpisode(ep, curSeason!.episodes, idx, h?.positionSec || 0)} className="focus-ring flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-black text-black hover:brightness-110">
                            <Icon name="play" size={12} filled /> {h?.positionSec ? t("resume") : t("play")}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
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
          onPrev={playing.idx > 0 ? () => { const ep = playing.list[playing.idx - 1]; playEpisode(ep, playing.list, playing.idx - 1); } : undefined}
          onNext={playing.idx < playing.list.length - 1 ? () => { const ep = playing.list[playing.idx + 1]; playEpisode(ep, playing.list, playing.idx + 1); } : undefined}
          onProgress={(p, d) => api.histSave({ itemType: "episode", itemId: playing.itemId, subId: detail?.subId || 0, name: playing.title, poster: playing.poster || "", streamUrl: playing.url, positionSec: Math.round(p), durationSec: Math.round(d) })}
        />
      )}
    </div>
  );
}

export default function SeriesPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><Spinner size={32} /></div>}>
      <SeriesInner />
    </Suspense>
  );
}
