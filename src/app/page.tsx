"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api, channelStreamUrl, fmtClock, fmtDate, type Channel, type HistItem, type Vod } from "@/lib/api";
import { useApp } from "@/lib/appctx";
import { useI18n } from "@/lib/i18n";
import { Badge, ChannelLogo, EmptyState, Icon, PosterCard, QualBadge, SectionTitle, Spinner } from "@/components/ui";
import Player from "@/components/Player";

export default function HomePage() {
  const { t, lang } = useI18n();
  const { activeSub, settings } = useApp();
  const [data, setData] = useState<any>(null);
  const [now, setNow] = useState(new Date());
  const [playing, setPlaying] = useState<{ title: string; url: string; kind: "live" | "vod"; icon?: string; poster?: string; itemId?: number; itemType?: string; resumeSec?: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const iv = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    setLoading(true);
    api.home().then((d) => { setData(d); setLoading(false); }).catch(() => setLoading(false));
  }, [activeSub?.id]);

  const featList: Vod[] = useMemo(() => (data?.movies ? data.movies.slice(0, 6) : []), [data]);
  const [fi, setFi] = useState(0);
  useEffect(() => {
    if (featList.length < 2) return;
    const iv = window.setInterval(() => setFi((i) => i + 1), 9000);
    return () => window.clearInterval(iv);
  }, [featList.length]);
  const featured: Vod | null = featList.length ? featList[fi % featList.length] : null;

  const playChannel = (ch: Channel) => {
    const url = channelStreamUrl(activeSub, ch);
    setPlaying({ title: ch.name, url, kind: "live", icon: ch.icon, itemId: ch.id, itemType: "channel" });
    api.histSave({ itemType: "channel", itemId: ch.id, subId: ch.subId, name: ch.name, poster: ch.icon, streamUrl: url });
  };
  const playMovie = async (m: Vod) => {
    const info = await api.vodInfo(m.id).catch(() => null);
    const url = info?.streamUrl || m.streamUrl;
    if (!url) return;
    setPlaying({ title: m.name, url, kind: "vod", poster: m.poster, itemId: m.id, itemType: "movie" });
  };

  if (!activeSub) {
    return (
      <div className="p-6">
        <EmptyState
          icon="link"
          title={t("noSubs")}
          desc={t("legalNote")}
          action={
            <Link href="/settings" data-nav className="focus-ring rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-black text-black">
              {t("addSubscription")}
            </Link>
          }
        />
      </div>
    );
  }

  if (settings?.simpleHome) {
    const big = [
      { href: "/live", icon: "tv", label: t("nav_live") },
      { href: "/movies", icon: "film", label: t("nav_movies") },
      { href: "/series", icon: "series", label: t("nav_series") },
      { href: "/catchup", icon: "catchup", label: t("nav_catchup") },
    ];
    const small = [
      { href: "/radio", icon: "radio", label: t("nav_radio") },
      { href: "/downloads", icon: "download", label: t("nav_downloads") },
      { href: "/favorites", icon: "heart", label: t("nav_favorites") },
      { href: "/history", icon: "history", label: t("nav_history") },
      { href: "/search", icon: "search", label: t("nav_search") },
      { href: "/settings", icon: "settings", label: t("nav_settings") },
    ];
    return (
      <div className="mx-auto max-w-4xl p-6">
        <header className="mb-6 flex items-center justify-between">
          <div>
            <p className="text-3xl font-black text-[var(--accent)]">{fmtClock(now, lang)}</p>
            <p className="text-sm text-white/60">{fmtDate(now.getTime() / 1000, lang)}</p>
          </div>
          <Badge tone="gold">{activeSub.name}</Badge>
        </header>
        <div className="grid grid-cols-2 gap-4">
          {big.map((b) => (
            <Link key={b.href} href={b.href} data-nav className="focus-ring flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-[var(--panel)] p-8 hover:border-[var(--accent)]">
              <Icon name={b.icon} size={44} />
              <span className="text-lg font-black">{b.label}</span>
            </Link>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {small.map((b) => (
            <Link key={b.href} href={b.href} data-nav className="focus-ring flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/75 hover:bg-white/10">
              <Icon name={b.icon} size={16} /> {b.label}
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* hero */}
      <div className="relative min-h-[380px] overflow-hidden">
        {featured?.backdrop || featured?.poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={featured.backdrop || featured.poster} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
        ) : (
          <div className="sp-stars absolute inset-0 bg-gradient-to-br from-[#12224a] via-[#0a1120] to-[#0a1120]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-transparent to-[var(--bg)]/70" />
        <div className="relative flex items-center gap-3 px-6 pt-4 md:px-10">
          <span className="text-2xl font-black text-[var(--accent)]">{fmtClock(now, lang)}</span>
          <span className="text-sm text-white/60">{fmtDate(now.getTime() / 1000, lang)}</span>
          <span className="ms-auto flex items-center gap-2">
            <Badge tone="gold">{activeSub.name}</Badge>
            <Link href="/settings" data-nav className="focus-ring flex items-center gap-1.5 rounded-full border border-white/20 bg-black/30 px-3 py-1.5 text-xs font-bold text-white/80 hover:bg-black/50" aria-label={t("nav_settings")}>
              <Icon name="settings" size={13} /> OK
            </Link>
          </span>
        </div>
        <div className="relative flex flex-col gap-4 p-6 pt-5 md:flex-row md:items-end md:justify-between md:p-10 md:pt-6">
          <div className="max-w-2xl">
            {loading ? (
              <Spinner size={30} />
            ) : featured ? (
              <>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge tone="gold">{t("featured")}</Badge>
                  <Badge tone="gray">{t("movie")}</Badge>
                  {featured.rating && <Badge tone="gold"><Icon name="star" size={10} filled /> {featured.rating}</Badge>}
                  {featured.year && <Badge tone="gray">{featured.year}</Badge>}
                </div>
                <h1 className="text-3xl font-black sm:text-4xl">{featured.name}</h1>
                {featured.plot && <p className="mt-2 line-clamp-2 text-sm text-white/70">{featured.plot}</p>}
                <div className="mt-4 flex gap-2">
                  <button type="button" data-nav onClick={() => playMovie(featured)} className="focus-ring flex items-center gap-2 rounded-full bg-[var(--accent)] px-7 py-2.5 font-black text-black shadow-[0_0_24px_rgba(247,200,30,0.35)] hover:brightness-110">
                    <Icon name="play" size={18} filled /> {t("play")}
                  </button>
                  <Link href="/movies" data-nav className="focus-ring flex items-center gap-2 rounded-full border border-white/30 bg-black/30 px-6 py-2.5 font-bold text-white/90 hover:bg-black/50">
                    <Icon name="info" size={18} /> {t("moreInfo")}
                  </Link>
                </div>
                {featList.length > 1 && (
                  <div className="mt-4 flex gap-1.5">
                    {featList.map((m, i) => (
                      <button key={m.id} type="button" data-nav onClick={() => setFi(i)} aria-label={`${t("featured")} ${i + 1}`} className={`focus-ring h-1.5 rounded-full transition-all ${i === fi % featList.length ? "w-7 bg-[var(--accent)]" : "w-1.5 bg-white/30 hover:bg-white/60"}`} />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <EmptyState icon="film" title={t("empty")} desc={t("noSubs")} />
            )}
          </div>
          {featured?.poster && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={featured.poster} alt={featured.name} className="hidden h-56 w-40 rounded-xl border border-white/15 object-cover shadow-2xl lg:block" />
          )}
        </div>
      </div>

      <div className="space-y-7 p-6">
        {!!data?.channels?.length && (
          <section>
            <SectionTitle>{t("popularChannels")}</SectionTitle>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {data.channels.map((ch: Channel) => (
                <button key={ch.id} type="button" data-nav onClick={() => playChannel(ch)} className="focus-ring flex w-[110px] shrink-0 flex-col items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-3 hover:border-[var(--accent)]">
                  <ChannelLogo src={ch.icon} name={ch.name} size={52} />
                  <span className="w-full truncate text-center text-[11px] font-bold text-white/80">{ch.name}</span>
                  <QualBadge q={ch.quality} />
                </button>
              ))}
            </div>
          </section>
        )}
        {!!data?.continue?.length && (
          <section>
            <SectionTitle>{t("continueWatching")}</SectionTitle>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {data.continue.map((h: HistItem) => (
                <button
                  key={`${h.itemType}-${h.itemId}`}
                  type="button"
                  data-nav
                  onClick={() => {
                    if (h.streamUrl)
                      setPlaying({
                        title: h.name,
                        url: h.streamUrl,
                        kind: h.itemType === "channel" ? "live" : "vod",
                        poster: h.poster,
                        icon: h.itemType === "channel" ? h.poster : undefined,
                        itemId: h.itemId,
                        itemType: h.itemType,
                        resumeSec: h.positionSec,
                      });
                  }}
                  className="focus-ring relative w-[150px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/[0.05] text-start"
                >
                  <span className="flex aspect-video items-center justify-center bg-gradient-to-br from-[#152542] to-[#0a1322]">
                    {h.poster ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={h.poster} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Icon name="play" size={26} />
                    )}
                  </span>
                  {h.durationSec > 0 && (
                    <span className="absolute inset-x-0 bottom-6 h-1 bg-black/60">
                      <span className="block h-full bg-[var(--accent)]" style={{ width: `${Math.min(100, (h.positionSec / h.durationSec) * 100)}%` }} />
                    </span>
                  )}
                  <span className="block truncate px-2 py-1.5 text-[11px] font-bold text-white/85">{h.name}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        {!!data?.movies?.length && (
          <section>
            <SectionTitle>{t("popularMovies")}</SectionTitle>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {data.movies.map((m: Vod) => (
                <PosterCard key={m.id} title={m.name} poster={m.poster} rating={m.rating} quality={m.year} onClick={() => playMovie(m)} />
              ))}
            </div>
          </section>
        )}
        {!!data?.series?.length && (
          <section>
            <SectionTitle>{t("nav_series")}</SectionTitle>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {data.series.map((m: Vod) => (
                <Link key={m.id} href={`/series?open=${m.id}`} data-nav className="focus-ring shrink-0 rounded-xl">
                  <PosterCard title={m.name} poster={m.poster} rating={m.rating} onClick={() => {}} />
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      {playing && (
        <Player
          open
          title={playing.title}
          url={playing.url}
          kind={playing.kind}
          poster={playing.poster}
          icon={playing.icon}
          resumeSec={playing.resumeSec || 0}
          onClose={() => setPlaying(null)}
          onProgress={
            playing.kind === "vod" && playing.itemId
              ? (p, d) =>
                  api.histSave({ itemType: playing.itemType || "movie", itemId: playing.itemId, name: playing.title, poster: playing.poster || "", streamUrl: playing.url, positionSec: Math.round(p), durationSec: Math.round(d) })
              : undefined
          }
        />
      )}
    </div>
  );
}
