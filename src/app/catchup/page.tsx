"use client";
import { useEffect, useMemo, useState } from "react";
import { api, catchupUrlFor, fmtTime, type Channel, type EpgProgramme } from "@/lib/api";
import { useApp } from "@/lib/appctx";
import { useI18n } from "@/lib/i18n";
import { Badge, ChannelLogo, EmptyState, Icon, Spinner } from "@/components/ui";
import Player from "@/components/Player";

export default function CatchupPage() {
  const { t, lang } = useI18n();
  const { activeSub } = useApp();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Channel | null>(null);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [items, setItems] = useState<EpgProgramme[]>([]);
  const [supported, setSupported] = useState(true);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingArch, setLoadingArch] = useState(false);
  const [playing, setPlaying] = useState<{ title: string; url: string } | null>(null);

  useEffect(() => {
    if (!activeSub) return;
    setLoadingList(true);
    api.channels({ kind: "live", limit: 3000 }).then((r) => {
      setChannels(r.items.filter((c) => c.tvArchive === 1 || !!c.catchup || !!c.catchupSource || !!c.timeshift));
      setLoadingList(false);
    }).catch(() => setLoadingList(false));
  }, [activeSub?.id]);

  useEffect(() => {
    if (!sel) return;
    setLoadingArch(true);
    api.archive(sel.id, date).then((r) => {
      setItems(r.items);
      setSupported(r.supported);
      setLoadingArch(false);
    }).catch(() => { setLoadingArch(false); setItems([]); });
  }, [sel?.id, date]);

  const days = useMemo(() => {
    const out: { value: string; label: string }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(Date.now() - i * 86400000);
      out.push({
        value: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString(lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-FR" : "en-GB", { weekday: "short", day: "numeric", month: "numeric" }),
      });
    }
    return out;
  }, [lang]);

  const filtered = channels.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));

  const playProgramme = (p: EpgProgramme) => {
    if (!sel || !activeSub) return;
    const durMin = Math.max(1, Math.round((p.end - p.start) / 60));
    const url = catchupUrlFor(activeSub, sel, p.start, durMin);
    if (!url) return;
    setPlaying({ title: `${sel.name} — ${p.title}`, url });
    api.histSave({ itemType: "channel", itemId: sel.id, subId: sel.subId, name: sel.name, poster: sel.icon, streamUrl: url });
  };

  if (!activeSub) {
    return <div className="p-6"><EmptyState icon="link" title={t("noSubs")} action={<a data-nav href="/settings" className="focus-ring rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-black text-black">{t("addSubscription")}</a>} /></div>;
  }

  return (
    <div className="flex h-screen">
      <div className="hidden w-[300px] shrink-0 flex-col border-e border-white/10 bg-[var(--panel2)] lg:flex">
        <div className="border-b border-white/10 p-3">
          <h1 className="mb-2 flex items-center gap-2 text-sm font-black"><Icon name="catchup" size={16} className="text-[var(--accent)]" /> {t("catchupTitle")}</h1>
          <div className="flex items-center gap-2 rounded-xl border border-[var(--accent)]/50 bg-black/30 px-3 py-2">
            <Icon name="search" size={15} className="text-[var(--accent)]" />
            <input data-nav value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchChannels")} className="w-full bg-transparent text-sm outline-none placeholder:text-white/35" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {loadingList ? (
            <div className="flex justify-center p-8"><Spinner /></div>
          ) : filtered.length === 0 ? (
            <p className="p-6 text-center text-sm text-white/45">{t("noResults")}</p>
          ) : (
            filtered.map((c) => (
              <button key={c.id} type="button" data-nav onClick={() => setSel(c)} className={`focus-ring mb-1 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-start ${sel?.id === c.id ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "hover:bg-white/5"}`}>
                <ChannelLogo src={c.icon} name={c.name} size={34} />
                <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{c.name}</span>
                <Badge tone="green">TV</Badge>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-4">
        <div className="mb-3 lg:hidden">
          <select data-nav value={sel?.id || ""} onChange={(e) => setSel(channels.find((c) => c.id === Number(e.target.value)) || null)} className="focus-ring w-full rounded-xl border border-white/15 bg-[#0e1a2e] px-3 py-2 text-sm">
            <option value="">{t("channelsLoaded")}…</option>
            {filtered.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        {!sel ? (
          <EmptyState icon="catchup" title={t("catchupTitle")} desc={t("selectDate")} />
        ) : (
          <>
            <div className="mb-3 flex items-center gap-2 overflow-x-auto pb-1">
              {days.map((d) => (
                <button key={d.value} type="button" data-nav onClick={() => setDate(d.value)} className={`focus-ring shrink-0 rounded-xl border px-4 py-2 text-xs font-bold ${date === d.value ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-white/15 bg-white/5 text-white/70 hover:bg-white/10"}`}>
                  {d.label}
                </button>
              ))}
            </div>
            {!supported ? (
              <EmptyState icon="alert" title={t("catchupUnsupported")} />
            ) : loadingArch ? (
              <div className="flex justify-center p-16"><Spinner size={30} /></div>
            ) : items.length === 0 ? (
              <EmptyState icon="calendar" title={t("archiveEmpty")} />
            ) : (
              <div className="grid flex-1 content-start gap-2 overflow-y-auto pe-1 md:grid-cols-2 xl:grid-cols-3">
                {items.map((p) => (
                  <div key={p.id} className="flex flex-col rounded-xl border border-white/10 bg-white/[0.04] p-3">
                    <p className="text-xs font-black text-[var(--accent)]">{fmtTime(p.start, lang)} — {fmtTime(p.end, lang)}</p>
                    <p className="mt-1 line-clamp-2 text-sm font-bold text-white/90">{p.title}</p>
                    {p.description && <p className="mt-1 line-clamp-2 text-[11px] text-white/50">{p.description}</p>}
                    <button type="button" data-nav onClick={() => playProgramme(p)} className="focus-ring mt-2 flex items-center gap-1.5 self-start rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-black text-black hover:brightness-110">
                      <Icon name="play" size={12} filled /> {t("playArchive")}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {playing && <Player open title={playing.title} url={playing.url} kind="vod" onClose={() => setPlaying(null)} />}
    </div>
  );
}
