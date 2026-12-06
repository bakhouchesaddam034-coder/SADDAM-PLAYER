"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, channelStreamUrl, type FavItem } from "@/lib/api";
import { useApp } from "@/lib/appctx";
import { useI18n } from "@/lib/i18n";
import { ChannelLogo, EmptyState, Icon, PosterCard, Select } from "@/components/ui";
import Player from "@/components/Player";

export default function FavoritesPage() {
  const { t } = useI18n();
  const { activeSub } = useApp();
  const [list, setList] = useState("main");
  const [items, setItems] = useState<FavItem[]>([]);
  const [playing, setPlaying] = useState<{ title: string; url: string; kind: "live" | "vod"; icon?: string; poster?: string } | null>(null);

  const reload = () => api.favs({ list }).then((r) => setItems(r.items)).catch(() => {});
  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list]);

  const open = async (f: FavItem) => {
    if (f.itemType === "channel" || f.itemType === "radio") {
      const url = f.meta?.url || "";
      if (!url) return;
      setPlaying({ title: f.name, url, kind: f.itemType === "radio" ? "vod" : "live", icon: f.meta?.icon });
      api.histSave({ itemType: f.itemType, itemId: f.itemId, subId: f.meta?.subId || 0, name: f.name, poster: f.meta?.icon || "", streamUrl: url });
    } else if (f.itemType === "movie") {
      const info = await api.vodInfo(f.itemId).catch(() => null);
      if (info?.streamUrl) setPlaying({ title: f.name, url: info.streamUrl, kind: "vod", poster: f.meta?.poster });
    }
  };

  const move = async (f: FavItem, to: string) => {
    await api.favMove(f.itemType, f.itemId, list, to);
    reload();
  };
  const remove = async (f: FavItem) => {
    await api.favRemove(f.itemType, f.itemId, list);
    reload();
  };

  const channels = items.filter((i) => i.itemType === "channel" || i.itemType === "radio");
  const vods = items.filter((i) => i.itemType === "movie" || i.itemType === "series");

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-black"><Icon name="heart" size={24} className="text-[var(--accent)]" filled /> {t("favoritesTitle")}</h1>
        <Select value={list} onChange={setList} label={t("favoritesTitle")} options={[{ value: "main", label: t("mainList") }, { value: "fav1", label: t("fav1") }, { value: "fav2", label: t("fav2") }]} />
        <span className="text-sm text-white/45">({items.length})</span>
      </div>

      {items.length === 0 ? (
        <EmptyState icon="heart" title={t("noFavorites")} />
      ) : (
        <div className="space-y-8">
          {!!channels.length && (
            <section>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {channels.map((f) => (
                  <div key={f.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
                    <button type="button" data-nav onClick={() => open(f)} className="focus-ring flex min-w-0 flex-1 items-center gap-3 text-start">
                      <ChannelLogo src={f.meta?.icon || ""} name={f.name} size={38} />
                      <span className="min-w-0 flex-1 truncate text-sm font-bold">{f.name}</span>
                      <Icon name="play" size={16} filled className="text-[var(--accent)]" />
                    </button>
                    <select data-nav value="" onChange={(e) => e.target.value && move(f, e.target.value)} className="focus-ring rounded-lg border border-white/15 bg-[#0e1a2e] px-1.5 py-1 text-[10px]" aria-label={t("moveFav")}>
                      <option value="">⇄</option>
                      {["main", "fav1", "fav2"].filter((l) => l !== list).map((l) => (
                        <option key={l} value={l}>{l === "main" ? t("mainList") : l === "fav1" ? t("fav1") : t("fav2")}</option>
                      ))}
                    </select>
                    <button type="button" data-nav onClick={() => remove(f)} className="focus-ring rounded-lg p-1.5 text-white/45 hover:text-rose-400" aria-label={t("remove")}>
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
          {!!vods.length && (
            <section>
              <div className="flex flex-wrap gap-3">
                {vods.map((f) => (
                  <div key={f.id} className="relative">
                    {f.itemType === "series" ? (
                      <Link href={`/series?open=${f.itemId}`} data-nav className="focus-ring block rounded-xl">
                        <PosterCard title={f.name} poster={f.meta?.poster || ""} rating={f.meta?.rating || ""} onClick={() => {}} />
                      </Link>
                    ) : (
                      <PosterCard title={f.name} poster={f.meta?.poster || ""} rating={f.meta?.rating || ""} onClick={() => open(f)} />
                    )}
                    <button type="button" data-nav onClick={() => remove(f)} className="focus-ring absolute top-8 end-1.5 rounded-lg bg-black/70 p-1 text-white/60 hover:text-rose-400" aria-label={t("remove")}>
                      <Icon name="trash" size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      {playing && <Player open title={playing.title} url={playing.url} kind={playing.kind} icon={playing.icon} poster={playing.poster} onClose={() => setPlaying(null)} />}
      {!activeSub && items.length === 0 && <p className="mt-4 text-center text-xs text-white/40">{t("legalNote")}</p>}
    </div>
  );
}
