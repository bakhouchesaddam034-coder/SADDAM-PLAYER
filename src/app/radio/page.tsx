"use client";
import Hls from "hls.js";
import { useEffect, useRef, useState } from "react";
import { api, channelStreamUrl, type Category, type Channel, type FavItem } from "@/lib/api";
import { useApp } from "@/lib/appctx";
import { useI18n } from "@/lib/i18n";
import { ChannelLogo, EmptyState, Icon, Select, Spinner } from "@/components/ui";

export default function RadioPage() {
  const { t } = useI18n();
  const { activeSub } = useApp();
  const [cats, setCats] = useState<Category[]>([]);
  const [selCat, setSelCat] = useState<string>("all");
  const [stations, setStations] = useState<Channel[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [favs, setFavs] = useState<FavItem[]>([]);
  const [current, setCurrent] = useState<Channel | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  const reloadFavs = () => api.favs({ type: "radio" }).then((r) => setFavs(r.items)).catch(() => {});

  useEffect(() => {
    if (!activeSub) return;
    api.categories("radio").then((r) => setCats(r.items)).catch(() => {});
    reloadFavs();
  }, [activeSub?.id]);

  useEffect(() => {
    if (!activeSub) return;
    setLoading(true);
    let cancelled = false;
    (async () => {
      try {
        if (selCat === "fav") {
          const r = await api.favs({ list: "main", type: "radio" });
          if (!cancelled) setStations(r.items.map((f) => ({ id: f.itemId, subId: f.meta?.subId || 0, categoryId: null, kind: "radio", xtreamId: "", name: f.name, icon: f.meta?.icon || "", streamUrl: f.meta?.url || "", quality: "", epgId: "", catchup: "", catchupSource: "", timeshift: "", tvArchive: 0 })));
          return;
        }
        const r = await api.channels({ kind: "radio", cat: selCat, q, limit: 1000 });
        if (!cancelled) setStations(r.items);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [activeSub?.id, selCat, q]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !current) return;
    setError(false);
    if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }
    const url = current.streamUrl;
    const isHls = /\.m3u8($|\?)/i.test(url);
    if (isHls && Hls.isSupported()) {
      const hls = new Hls();
      hlsRef.current = hls;
      hls.loadSource(url);
      hls.attachMedia(audio);
      hls.on(Hls.Events.MANIFEST_PARSED, () => audio.play().then(() => setPlaying(true)).catch(() => setError(true)));
      hls.on(Hls.Events.ERROR, (_e, d) => { if (d.fatal) setError(true); });
    } else {
      audio.src = url;
      audio.play().then(() => setPlaying(true)).catch(() => setError(true));
    }
    api.histSave({ itemType: "radio", itemId: current.id, subId: current.subId, name: current.name, poster: current.icon, streamUrl: url });
    return () => { if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; } };
  }, [current?.id]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) { audio.pause(); setPlaying(false); }
    else audio.play().then(() => setPlaying(true)).catch(() => setError(true));
  };

  const toggleFav = async (st: Channel) => {
    const exists = favs.some((f) => f.itemId === st.id);
    if (exists) await api.favRemove("radio", st.id);
    else await api.favAdd({ itemType: "radio", itemId: st.id, name: st.name, meta: { icon: st.icon, url: channelStreamUrl(activeSub, st), subId: st.subId } });
    reloadFavs();
  };

  if (!activeSub) {
    return <div className="p-6"><EmptyState icon="link" title={t("noSubs")} action={<a data-nav href="/settings" className="focus-ring rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-black text-black">{t("addSubscription")}</a>} /></div>;
  }

  return (
    <div className="min-h-screen p-4 pb-28 md:p-6 md:pb-28">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="flex items-center gap-2 text-xl font-black"><Icon name="radio" size={22} className="text-[var(--accent)]" /> {t("nav_radio")}</h1>
        <span className="text-sm text-white/45">({stations.length})</span>
        <Select value={selCat} onChange={setSelCat} label={t("categories")} options={[{ value: "all", label: t("allChannels") }, { value: "fav", label: t("myFavorites") }, ...cats.map((c) => ({ value: String(c.id), label: c.name }))]} />
        <div className="ms-auto flex items-center gap-2 rounded-xl border border-[var(--accent)]/50 bg-black/30 px-3 py-2">
          <Icon name="search" size={15} className="text-[var(--accent)]" />
          <input data-nav value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchChannels")} className="w-40 bg-transparent text-sm outline-none placeholder:text-white/35" />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center p-16"><Spinner size={32} /></div>
      ) : stations.length === 0 ? (
        <EmptyState icon="radio" title={t("noResults")} />
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {stations.map((st) => {
            const active = current?.id === st.id;
            const isFav = favs.some((f) => f.itemId === st.id);
            return (
              <div key={st.id} className={`flex items-center gap-3 rounded-xl border p-3 ${active ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-white/10 bg-white/[0.04]"}`}>
                <ChannelLogo src={st.icon} name={st.name} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-white/90">{st.name}</p>
                  <p className="text-[11px] text-white/45">{active ? (playing ? t("liveNow") : t("stopped")) : t("station")}</p>
                </div>
                <button type="button" data-nav onClick={() => toggleFav(st)} aria-label={t("addFav")} className={`focus-ring rounded-lg p-2 ${isFav ? "text-[var(--accent)]" : "text-white/40 hover:text-white"}`}>
                  <Icon name="heart" size={16} filled={isFav} />
                </button>
                <button type="button" data-nav onClick={() => setCurrent(st)} className="focus-ring rounded-lg bg-[var(--accent)] p-2 text-black hover:brightness-110" aria-label={t("play")}>
                  <Icon name={active && playing ? "pause" : "play"} size={16} filled={!(active && playing)} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* sticky radio player bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0b1424]/95 backdrop-blur md:ps-[92px]">
        <div className="flex items-center gap-3 px-4 py-3">
          <ChannelLogo src={current?.icon || ""} name={current?.name || "—"} size={42} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{current?.name || t("radioPlayer")}</p>
            <p className="flex items-center gap-1.5 text-[11px] text-white/50">
              {error ? <span className="text-rose-400">{t("streamError")}</span> : playing ? <span className="flex items-center gap-1 text-emerald-300"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> {t("liveNow")}</span> : t("stopped")}
            </p>
          </div>
          <button type="button" data-nav onClick={toggle} disabled={!current} className="focus-ring rounded-full bg-[var(--accent)] p-3 text-black disabled:opacity-40" aria-label={playing ? t("pause") : t("play")}>
            <Icon name={playing ? "pause" : "play"} size={20} filled={!playing} />
          </button>
          <button type="button" data-nav onClick={() => { setCurrent(null); setPlaying(false); if (audioRef.current) audioRef.current.pause(); }} disabled={!current} className="focus-ring rounded-full border border-white/20 p-3 text-white/70 disabled:opacity-40" aria-label={t("stop")}>
            <Icon name="x" size={18} />
          </button>
        </div>
      </div>
      <audio ref={audioRef} onPlaying={() => { setPlaying(true); setError(false); }} onPause={() => setPlaying(false)} onError={() => setError(true)} />
    </div>
  );
}
