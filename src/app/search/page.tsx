"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, channelStreamUrl, type Channel, type Vod } from "@/lib/api";
import { useApp } from "@/lib/appctx";
import { useI18n } from "@/lib/i18n";
import { ChannelLogo, EmptyState, Icon, PosterCard, QualBadge, SectionTitle, Spinner } from "@/components/ui";
import Player from "@/components/Player";

export default function SearchPage() {
  const { t } = useI18n();
  const { activeSub } = useApp();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<{ channels: Channel[]; movies: Vod[]; series: Vod[]; radio: Channel[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState<{ title: string; url: string; kind: "live" | "vod"; icon?: string; poster?: string } | null>(null);

  useEffect(() => {
    if (q.trim().length < 2) {
      setRes(null);
      return;
    }
    setLoading(true);
    const h = window.setTimeout(() => {
      api.search(q).then((r) => { setRes(r); setLoading(false); }).catch(() => setLoading(false));
    }, 350);
    return () => window.clearTimeout(h);
  }, [q]);

  const playChannel = (ch: Channel) => {
    const url = channelStreamUrl(activeSub, ch);
    setPlaying({ title: ch.name, url, kind: ch.kind === "radio" ? "vod" : "live", icon: ch.icon });
    api.histSave({ itemType: ch.kind === "radio" ? "radio" : "channel", itemId: ch.id, subId: ch.subId, name: ch.name, poster: ch.icon, streamUrl: url });
  };
  const playMovie = async (m: Vod) => {
    const info = await api.vodInfo(m.id).catch(() => null);
    const url = info?.streamUrl || m.streamUrl;
    if (url) setPlaying({ title: m.name, url, kind: "vod", poster: m.poster });
  };

  const count = res ? res.channels.length + res.movies.length + res.series.length + res.radio.length : 0;

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-4 flex items-center gap-2 text-2xl font-black"><Icon name="search" size={24} className="text-[var(--accent)]" /> {t("searchTitle")}</h1>
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--accent)]/50 bg-black/30 px-4 py-3">
          <Icon name="search" size={18} className="text-[var(--accent)]" />
          <input autoFocus data-nav value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPlaceholder")} className="w-full bg-transparent text-base outline-none placeholder:text-white/35" />
          {q && (
            <button type="button" data-nav onClick={() => setQ("")} className="focus-ring rounded-lg p-1 text-white/50 hover:text-white" aria-label={t("close")}>
              <Icon name="x" size={16} />
            </button>
          )}
        </div>
        <p className="mt-2 text-xs text-white/45">{t("searchHint")}</p>

        {!activeSub ? (
          <div className="mt-6"><EmptyState icon="link" title={t("noSubs")} action={<Link href="/settings" data-nav className="focus-ring rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-black text-black">{t("addSubscription")}</Link>} /></div>
        ) : loading ? (
          <div className="flex justify-center p-16"><Spinner size={32} /></div>
        ) : res && count === 0 ? (
          <div className="mt-6"><EmptyState icon="search" title={t("noResults")} /></div>
        ) : res ? (
          <div className="mt-6 space-y-8">
            <p className="text-sm text-white/55">{count} {t("results")}</p>
            {!!res.channels.length && (
              <section>
                <SectionTitle>{t("inChannels")}</SectionTitle>
                <div className="grid gap-2 sm:grid-cols-2">
                  {res.channels.map((ch) => (
                    <button key={ch.id} type="button" data-nav onClick={() => playChannel(ch)} className="focus-ring flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-2.5 text-start hover:border-[var(--accent)]">
                      <ChannelLogo src={ch.icon} name={ch.name} size={38} />
                      <span className="min-w-0 flex-1 truncate text-sm font-bold">{ch.name}</span>
                      <QualBadge q={ch.quality} />
                      <Icon name="play" size={16} filled className="text-[var(--accent)]" />
                    </button>
                  ))}
                </div>
              </section>
            )}
            {!!res.movies.length && (
              <section>
                <SectionTitle>{t("inMovies")}</SectionTitle>
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {res.movies.map((m) => <PosterCard key={m.id} title={m.name} poster={m.poster} rating={m.rating} onClick={() => playMovie(m)} />)}
                </div>
              </section>
            )}
            {!!res.series.length && (
              <section>
                <SectionTitle>{t("inSeries")}</SectionTitle>
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {res.series.map((m) => (
                    <Link key={m.id} href={`/series?open=${m.id}`} data-nav className="focus-ring shrink-0 rounded-xl">
                      <PosterCard title={m.name} poster={m.poster} rating={m.rating} onClick={() => {}} />
                    </Link>
                  ))}
                </div>
              </section>
            )}
            {!!res.radio.length && (
              <section>
                <SectionTitle>{t("inRadio")}</SectionTitle>
                <div className="grid gap-2 sm:grid-cols-2">
                  {res.radio.map((ch) => (
                    <button key={ch.id} type="button" data-nav onClick={() => playChannel(ch)} className="focus-ring flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-2.5 text-start hover:border-[var(--accent)]">
                      <ChannelLogo src={ch.icon} name={ch.name} size={38} />
                      <span className="min-w-0 flex-1 truncate text-sm font-bold">{ch.name}</span>
                      <Icon name="play" size={16} filled className="text-[var(--accent)]" />
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : null}
      </div>
      {playing && <Player open title={playing.title} url={playing.url} kind={playing.kind} icon={playing.icon} poster={playing.poster} onClose={() => setPlaying(null)} />}
    </div>
  );
}
