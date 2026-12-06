"use client";
import { useEffect, useState } from "react";
import { api, type HistItem } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Badge, ChannelLogo, EmptyState, Icon, Modal } from "@/components/ui";
import Player from "@/components/Player";

export default function HistoryPage() {
  const { t, lang } = useI18n();
  const [items, setItems] = useState<HistItem[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [playing, setPlaying] = useState<{ title: string; url: string; kind: "live" | "vod"; icon?: string; poster?: string; resume: number; itemId: number; itemType: string } | null>(null);

  const reload = () => api.history().then((r) => setItems(r.items)).catch(() => {});
  useEffect(() => {
    reload();
  }, []);

  const open = (h: HistItem) => {
    if (!h.streamUrl) return;
    setPlaying({ title: h.name, url: h.streamUrl, kind: h.itemType === "channel" || h.itemType === "radio" ? "live" : "vod", icon: h.itemType === "channel" || h.itemType === "radio" ? h.poster : undefined, poster: h.poster, resume: h.positionSec, itemId: h.itemId, itemType: h.itemType });
  };

  const typeLabel = (ty: string) => (ty === "channel" ? t("channel") : ty === "radio" ? t("station") : ty === "movie" ? t("movie") : t("episode"));

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-black"><Icon name="history" size={24} className="text-[var(--accent)]" /> {t("historyTitle")}</h1>
        <span className="text-sm text-white/45">({items.length})</span>
        {!!items.length && (
          <button type="button" data-nav onClick={() => setConfirm(true)} className="focus-ring ms-auto flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-2 text-sm font-bold text-rose-300 hover:bg-rose-500/20">
            <Icon name="trash" size={15} /> {t("clearHistory")}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState icon="history" title={t("noHistory")} />
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {items.map((h) => (
            <div key={`${h.itemType}-${h.itemId}`} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
              <button type="button" data-nav onClick={() => open(h)} className="focus-ring flex min-w-0 flex-1 items-center gap-3 text-start">
                <ChannelLogo src={h.poster} name={h.name} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{h.name}</span>
                  <span className="block text-[11px] text-white/45">
                    {new Date(h.updatedAt).toLocaleString(lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-FR" : "en-GB")}
                  </span>
                </span>
                {h.durationSec > 0 && (
                  <span className="hidden w-24 sm:block">
                    <span className="block h-1 overflow-hidden rounded-full bg-white/10">
                      <span className="block h-full bg-[var(--accent)]" style={{ width: `${Math.min(100, (h.positionSec / h.durationSec) * 100)}%` }} />
                    </span>
                  </span>
                )}
                <Badge tone="gray">{typeLabel(h.itemType)}</Badge>
                <Icon name="play" size={16} filled className="text-[var(--accent)]" />
              </button>
              <button type="button" data-nav onClick={() => api.histDelete(h.itemType, h.itemId).then(reload)} className="focus-ring rounded-lg p-1.5 text-white/45 hover:text-rose-400" aria-label={t("delete")}>
                <Icon name="trash" size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal open={confirm} onClose={() => setConfirm(false)} title={t("clearHistory")}>
        <p className="mb-4 text-sm text-white/70">{t("confirmClear")}</p>
        <div className="flex justify-end gap-2">
          <button type="button" data-nav onClick={() => setConfirm(false)} className="focus-ring rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-white/75">{t("no")}</button>
          <button type="button" data-nav onClick={() => { api.histClear().then(reload); setConfirm(false); }} className="focus-ring rounded-xl bg-rose-500 px-4 py-2 text-sm font-black text-white">{t("yes")}</button>
        </div>
      </Modal>

      {playing && (
        <Player
          open
          title={playing.title}
          url={playing.url}
          kind={playing.kind}
          icon={playing.icon}
          poster={playing.poster}
          resumeSec={playing.resume}
          onClose={() => setPlaying(null)}
          onProgress={playing.kind === "vod" ? (p, d) => api.histSave({ itemType: playing.itemType, itemId: playing.itemId, name: playing.title, poster: playing.poster || "", streamUrl: playing.url, positionSec: Math.round(p), durationSec: Math.round(d) }) : undefined}
        />
      )}
    </div>
  );
}
