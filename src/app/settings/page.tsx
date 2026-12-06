"use client";
import { useEffect, useRef, useState } from "react";
import { api, type Sub } from "@/lib/api";
import { useApp } from "@/lib/appctx";
import { LANGS, useI18n, type DictKey, type Lang } from "@/lib/i18n";
import { Badge, Icon, Modal, Select, Spinner, Toggle } from "@/components/ui";
import { useInstallPrompt } from "@/components/InstallPrompt";

type GroupKey = "subs" | "set_screen" | "set_live" | "set_langs" | "set_data" | "set_debug" | "set_about";

const GROUPS: { key: GroupKey; icon: string }[] = [
  { key: "subs", icon: "link" },
  { key: "set_screen", icon: "grid" },
  { key: "set_live", icon: "tv" },
  { key: "set_langs", icon: "globe" },
  { key: "set_data", icon: "download" },
  { key: "set_debug", icon: "settings" },
  { key: "set_about", icon: "info" },
];

export default function SettingsPage() {
  const { t, lang, setLang } = useI18n();
  const { settings, update, subs, refreshSubs } = useApp();
  const [group, setGroup] = useState<GroupKey>("subs");
  const [modal, setModal] = useState<null | { id?: number }>(null);
  const [form, setForm] = useState({ name: "", type: "xtream", baseUrl: "", username: "", password: "", playlistUrl: "", xmltvUrl: "" });
  const [busy, setBusy] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState<Record<number, string>>({});
  const [testMsg, setTestMsg] = useState("");
  const [confirmDel, setConfirmDel] = useState<Sub | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { canInstall, install } = useInstallPrompt();

  useEffect(() => {
    refreshSubs();
  }, [refreshSubs]);

  const openAdd = () => {
    setForm({ name: "", type: "xtream", baseUrl: "", username: "", password: "", playlistUrl: "", xmltvUrl: "" });
    setModal({});
  };
  const openEdit = (s: Sub) => {
    setForm({ name: s.name, type: s.type, baseUrl: s.baseUrl, username: s.username, password: s.password, playlistUrl: s.playlistUrl, xmltvUrl: s.xmltvUrl });
    setModal({ id: s.id });
  };
  const saveModal = async () => {
    if (modal?.id) {
      await api.updateSub(modal.id, form);
      setModal(null);
      refreshSubs();
      return;
    }
    const r = await api.addSub(form).catch(() => null);
    setModal(null);
    await refreshSubs();
    if (r?.item?.id) {
      const id = r.item.id;
      setBusy((b) => ({ ...b, [id]: "sync" }));
      const tr = await api.testSub(id).catch(() => ({ ok: false, message: "NETWORK" }));
      if (tr.ok) {
        const sr = await api.syncSub(id).catch(() => ({ ok: false, counts: null as any }));
        setMsg((m) => ({
          ...m,
          [id]: sr.ok
            ? `${t("syncDone")}: ${sr.counts?.live ?? 0} ${t("channelsLoaded")}, ${sr.counts?.movie ?? 0} ${t("moviesLoaded")}, ${sr.counts?.series ?? 0} ${t("seriesLoaded")}`
            : t("connFail"),
        }));
      } else {
        setMsg((m) => ({ ...m, [id]: `${t("connFail")}: ${tr.message || ""}` }));
      }
      setBusy((b) => ({ ...b, [id]: "" }));
      refreshSubs();
    }
  };
  const runTest = async (s: Sub) => {
    setBusy((b) => ({ ...b, [s.id]: "test" }));
    const r = await api.testSub(s.id).catch(() => ({ ok: false, message: "NETWORK" }));
    setMsg((m) => ({ ...m, [s.id]: r.ok ? t("connOk") : `${t("connFail")}: ${r.message}` }));
    setBusy((b) => ({ ...b, [s.id]: "" }));
  };
  const runSync = async (s: Sub) => {
    setBusy((b) => ({ ...b, [s.id]: "sync" }));
    const r = await api.syncSub(s.id).catch((e) => ({ ok: false, counts: null, error: e?.message }));
    setMsg((m) => ({ ...m, [s.id]: r.ok ? `${t("syncDone")}: ${r.counts?.live ?? 0} ${t("channelsLoaded")}, ${r.counts?.movie ?? 0} ${t("moviesLoaded")}, ${r.counts?.series ?? 0} ${t("seriesLoaded")}` : `${t("connFail")}: ${r.error || ""}` }));
    setBusy((b) => ({ ...b, [s.id]: "" }));
    refreshSubs();
  };

  const exportData = async () => {
    const [favs, hist, set] = await Promise.all([api.favs(), api.history(), api.settings()]);
    const blob = new Blob([JSON.stringify({ favorites: favs.items, history: hist.items, settings: set.item }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "saddam-player-data.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importData = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      for (const f of data.favorites || []) await api.favAdd({ itemType: f.itemType, itemId: f.itemId, listName: f.listName, name: f.name, meta: f.meta });
      for (const h of data.history || []) await api.histSave({ itemType: h.itemType, itemId: h.itemId, subId: h.subId, name: h.name, poster: h.poster, streamUrl: h.streamUrl, positionSec: h.positionSec, durationSec: h.durationSec });
      setTestMsg(t("importOk"));
    } catch {
      setTestMsg(t("importFail"));
    }
  };
  const clearLocal = async () => {
    localStorage.removeItem("sp_intro_seen");
    sessionStorage.removeItem("sp_intro_seen");
    try {
      const req = indexedDB.deleteDatabase("saddam-player");
      req.onsuccess = () => {};
    } catch {
      /* ignore */
    }
    setTestMsg(t("savedOk"));
  };

  const Row = ({ icon, label, desc, control }: { icon: string; label: string; desc?: string; control: React.ReactNode }) => (
    <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <span className="text-[var(--accent)]"><Icon name={icon} size={20} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-white/90">{label}</p>
        {desc && <p className="mt-0.5 text-xs leading-relaxed text-white/50">{desc}</p>}
      </div>
      {control}
    </div>
  );

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="mb-6 flex items-center gap-3">
        <span className="text-[var(--accent)]"><Icon name="settings" size={26} /></span>
        <h1 className="text-2xl font-black tracking-wide text-[var(--accent)]">{t("settingsTitle")}</h1>
        <Badge tone="gold" className="ms-auto">{t("set_general")}</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <div className="flex gap-1 overflow-x-auto lg:flex-col">
          {GROUPS.map((g) => (
            <button key={g.key} type="button" data-nav onClick={() => setGroup(g.key)} className={`focus-ring flex shrink-0 items-center gap-3 rounded-xl border px-4 py-3 text-start text-sm font-bold ${group === g.key ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-transparent text-white/75 hover:bg-white/5"}`}>
              <Icon name={g.icon} size={18} /> {g.key === "subs" ? t("subscriptions") : t(g.key as DictKey)}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {group === "subs" && (
            <>
              <div className="flex items-center justify-between">
                <p className="text-sm text-white/55">{t("legalNote")}</p>
                <button type="button" data-nav onClick={openAdd} className="focus-ring flex shrink-0 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-black text-black hover:brightness-110">
                  <Icon name="plus" size={16} /> {t("addSubscription")}
                </button>
              </div>
              {subs.length === 0 && <p className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-white/50">{t("noSubs")}</p>}
              {subs.map((s) => (
                <div key={s.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${s.isActive ? "bg-emerald-400" : "bg-white/25"}`} />
                    <p className="text-sm font-black">{s.name}</p>
                    <Badge tone="cyan">{s.type === "m3u" ? "M3U" : "Xtream"}</Badge>
                    {s.isActive && <Badge tone="green">{t("active")}</Badge>}
                    {s.expiryDate && <Badge tone="gray">{t("expiry")}: {/^\d+$/.test(s.expiryDate) ? new Date(Number(s.expiryDate) * 1000).toLocaleDateString() : s.expiryDate}</Badge>}
                    <span className="ms-auto flex gap-1.5">
                      {!s.isActive && (
                        <button type="button" data-nav onClick={() => api.updateSub(s.id, { isActive: true }).then(refreshSubs)} className="focus-ring rounded-lg border border-white/20 px-2.5 py-1.5 text-[11px] font-bold hover:bg-white/10">{t("setActive")}</button>
                      )}
                      <button type="button" data-nav onClick={() => runTest(s)} className="focus-ring flex items-center gap-1 rounded-lg border border-white/20 px-2.5 py-1.5 text-[11px] font-bold hover:bg-white/10">
                        {busy[s.id] === "test" ? <Spinner size={12} /> : <Icon name="wifi" size={12} />} {t("test")}
                      </button>
                      <button type="button" data-nav onClick={() => runSync(s)} className="focus-ring flex items-center gap-1 rounded-lg border border-[var(--accent)]/50 px-2.5 py-1.5 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent-soft)]">
                        {busy[s.id] === "sync" ? <Spinner size={12} /> : <Icon name="refresh" size={12} />} {t("sync")}
                      </button>
                      <button type="button" data-nav onClick={() => openEdit(s)} className="focus-ring rounded-lg border border-white/20 p-1.5 hover:bg-white/10" aria-label={t("edit")}><Icon name="edit" size={13} /></button>
                      <button type="button" data-nav onClick={() => setConfirmDel(s)} className="focus-ring rounded-lg border border-rose-400/40 p-1.5 text-rose-300 hover:bg-rose-500/10" aria-label={t("delete")}><Icon name="trash" size={13} /></button>
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-white/45">
                    {s.liveCount ?? 0} {t("channelsLoaded")} • {s.radioCount ?? 0} {t("radiosLoaded")} • {s.movieCount ?? 0} {t("moviesLoaded")} • {s.seriesCount ?? 0} {t("seriesLoaded")} • {t("lastSync")}: {s.lastSync ? new Date(s.lastSync).toLocaleString() : t("never")}
                  </p>
                  {msg[s.id] && <p className="mt-1 text-[11px] font-bold text-cyan-300">{msg[s.id]}</p>}
                </div>
              ))}
            </>
          )}

          {group === "set_screen" && settings && (
            <>
              <Row icon="grid" label={t("theme")} control={<Select value={settings.theme} onChange={(v) => update({ theme: v })} label={t("theme")} options={[{ value: "gold", label: t("themeGold") }, { value: "blue", label: t("themeBlue") }, { value: "purple", label: t("themePurple") }]} />} />
              <Row icon="home" label={t("simpleHome")} desc={t("simpleHomeDesc")} control={<Toggle checked={settings.simpleHome} onChange={(v) => update({ simpleHome: v })} label={t("simpleHome")} />} />
              <Row icon="info" label={t("keyHelp")} desc={t("keyHelpDesc")} control={<Toggle checked={settings.keyHelp} onChange={(v) => update({ keyHelp: v })} label={t("keyHelp")} />} />
              <Row icon="play" label={t("introToggle")} control={<Toggle checked={settings.introEnabled} onChange={(v) => update({ introEnabled: v })} label={t("introToggle")} />} />
              <Row icon="refresh" label={t("playIntroNow")} control={<button type="button" data-nav onClick={() => window.dispatchEvent(new Event("sp-intro-replay"))} className="focus-ring flex items-center gap-2 rounded-xl border border-[var(--accent)]/60 bg-[var(--accent-soft)] px-4 py-2 text-sm font-black text-[var(--accent)] hover:brightness-110"><Icon name="play" size={14} filled /> {t("playIntroNow")}</button>} />
              <Row icon="volume" label={t("soundToggle")} control={<Toggle checked={settings.soundEnabled} onChange={(v) => update({ soundEnabled: v })} label={t("soundToggle")} />} />
            </>
          )}

          {group === "set_live" && settings && (
            <>
              <p className="text-xs font-black uppercase tracking-wider text-[var(--accent)]">{t("playerSettings")}</p>
              <Row icon="tv" label={t("prefQuality")} control={<Select value={settings.preferredQuality} onChange={(v) => update({ preferredQuality: v })} label={t("prefQuality")} options={[{ value: "auto", label: t("auto") }, { value: "2160", label: "4K / 2160p" }, { value: "1080", label: "FHD / 1080p" }, { value: "720", label: "HD / 720p" }, { value: "480", label: "SD / 480p" }]} />} />
              <Row icon="refresh" label={t("autoRetryDesc")} control={<Toggle checked={settings.autoRetry} onChange={(v) => update({ autoRetry: v })} label={t("autoRetryDesc")} />} />
              <Row icon="wifi" label={t("proxyMode")} desc="HLS / CORS" control={<Select value={settings.proxyMode} onChange={(v) => update({ proxyMode: v })} label={t("proxyMode")} options={[{ value: "auto", label: t("proxyAuto") }, { value: "always", label: t("proxyAlways") }, { value: "direct", label: t("proxyDirect") }]} />} />
              <Row icon="cc" label={t("subtitlePref")} control={<Select value={settings.subtitleLang} onChange={(v) => update({ subtitleLang: v })} label={t("subtitlePref")} options={[{ value: "", label: t("auto") }, { value: "ar", label: "العربية" }, { value: "fr", label: "Français" }, { value: "en", label: "English" }]} />} />
              <Row icon="calendar" label={t("epgSource")} desc={t("epgFromServer")} control={<Badge tone="cyan">XMLTV / Xtream</Badge>} />
            </>
          )}

          {group === "set_langs" && settings && (
            <Row icon="globe" label={t("language")} control={<Select value={lang} onChange={(v) => { setLang(v as Lang); update({ lang: v }); }} label={t("language")} options={LANGS.map((l) => ({ value: l.code, label: l.label }))} />} />
          )}

          {group === "set_data" && (
            <>
              <Row icon="download" label={t("exportData")} control={<button type="button" data-nav onClick={exportData} className="focus-ring rounded-xl border border-white/20 px-4 py-2 text-sm font-bold hover:bg-white/10">{t("exportData")}</button>} />
              <Row icon="plus" label={t("importData")} control={<><input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} /><button type="button" data-nav onClick={() => fileRef.current?.click()} className="focus-ring rounded-xl border border-white/20 px-4 py-2 text-sm font-bold hover:bg-white/10">{t("importData")}</button></>} />
              <Row icon="trash" label={t("clearAllData")} control={<button type="button" data-nav onClick={clearLocal} className="focus-ring rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-2 text-sm font-bold text-rose-300 hover:bg-rose-500/20">{t("clearAllData")}</button>} />
              {testMsg && <p className="text-xs font-bold text-emerald-300">{testMsg}</p>}
            </>
          )}

          {group === "set_debug" && (
            <>
              <Row icon="wifi" label={t("testActive")} control={<button type="button" data-nav onClick={() => subs.find((s) => s.isActive) && runTest(subs.find((s) => s.isActive)!)} className="focus-ring flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2 text-sm font-bold hover:bg-white/10"><Icon name="wifi" size={15} /> {t("test")}</button>} />
              <Row icon="refresh" label={t("clearCache")} control={<button type="button" data-nav onClick={clearLocal} className="focus-ring rounded-xl border border-white/20 px-4 py-2 text-sm font-bold hover:bg-white/10">{t("clearCache")}</button>} />
              {subs.filter((s) => msg[s.id]).map((s) => (
                <p key={s.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs font-bold text-cyan-300">{s.name}: {msg[s.id]}</p>
              ))}
              {settings && <Row icon="settings" label={t("set_advanced")} desc={t("advancedDesc")} control={<Toggle checked={settings.advancedMode} onChange={(v) => update({ advancedMode: v })} label={t("set_advanced")} />} />}
            </>
          )}

          {group === "set_about" && (
            <>
              <Row
                icon="shield"
                label={t("installApp")}
                desc={t("installHint")}
                control={
                  canInstall ? (
                    <button type="button" data-nav onClick={() => install()} className="focus-ring shrink-0 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-black text-black hover:brightness-110">
                      {t("add")}
                    </button>
                  ) : (
                    <span className="max-w-[240px] text-end text-[11px] leading-snug text-white/50">{t("installManual")}</span>
                  )
                }
              />
              <Row
                icon="download"
                label={t("downloadApk")}
                desc={t("downloadApkHint")}
                control={
                  <a data-nav download href="/downloads/saddam-player-v1.0.0-debug.apk" className="focus-ring flex shrink-0 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-black text-black hover:brightness-110">
                    <Icon name="download" size={15} /> APK
                  </a>
                }
              />
              <Row
                icon="download"
                label={t("downloadSource")}
                desc={t("downloadSourceHint")}
                control={
                  <a data-nav download href="/downloads/saddam-player-source-v1.0.0.tar.gz" className="focus-ring flex shrink-0 items-center gap-2 rounded-xl border border-white/20 px-4 py-2 text-sm font-bold hover:bg-white/10">
                    <Icon name="download" size={15} /> tar.gz
                  </a>
                }
              />
              <Row icon="alert" label="APK (Android / Android TV)" desc={t("noApkYet")} control={<Badge tone="gray">GitHub Actions / Bubblewrap</Badge>} />
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-6 text-center">
              <p className="text-lg font-black tracking-widest text-[var(--accent)]">SADDAM PLAYER</p>
              <p className="mt-1 text-xs text-white/55">{t("tagline")}</p>
              <div className="mt-4 space-y-1 text-xs text-white/60">
                <p>{t("version")}: 1.0.0 (web/PWA)</p>
                <p>{t("buildInfo")}</p>
                <p>{t("minAndroid")}</p>
              </div>
                <p className="mt-4 text-[11px] leading-relaxed text-white/40">{t("legalNote")}</p>
              </div>
            </>
          )}
        </div>
      </div>

      {/* add / edit modal */}
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.id ? t("editSubscription") : t("addSubscription")}>
        <div className="space-y-3">
          <label className="block text-xs font-bold text-white/60">{t("subName")}
            <input data-nav value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="focus-ring mt-1 w-full rounded-xl border border-white/15 bg-[#0e1a2e] px-3 py-2 text-sm outline-none" />
          </label>
          <label className="block text-xs font-bold text-white/60">{t("subType")}
            <Select value={form.type} onChange={(v) => setForm({ ...form, type: v })} label={t("subType")} options={[{ value: "xtream", label: t("xtream") }, { value: "m3u", label: t("m3u") }]} />
          </label>
          {form.type === "xtream" ? (
            <>
              <label className="block text-xs font-bold text-white/60">{t("serverUrl")}
                <input data-nav dir="ltr" value={form.baseUrl} onChange={(e) => setForm({ ...form, baseUrl: e.target.value })} placeholder="http://server.com:8080" className="focus-ring mt-1 w-full rounded-xl border border-white/15 bg-[#0e1a2e] px-3 py-2 text-sm outline-none" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-bold text-white/60">{t("username")}
                  <input data-nav dir="ltr" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="focus-ring mt-1 w-full rounded-xl border border-white/15 bg-[#0e1a2e] px-3 py-2 text-sm outline-none" />
                </label>
                <label className="block text-xs font-bold text-white/60">{t("password")}
                  <input data-nav dir="ltr" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="focus-ring mt-1 w-full rounded-xl border border-white/15 bg-[#0e1a2e] px-3 py-2 text-sm outline-none" />
                </label>
              </div>
            </>
          ) : (
            <label className="block text-xs font-bold text-white/60">{t("playlistUrl")}
              <input data-nav dir="ltr" value={form.playlistUrl} onChange={(e) => setForm({ ...form, playlistUrl: e.target.value })} placeholder="http://server/playlist.m3u" className="focus-ring mt-1 w-full rounded-xl border border-white/15 bg-[#0e1a2e] px-3 py-2 text-sm outline-none" />
            </label>
          )}
          <label className="block text-xs font-bold text-white/60">{t("xmltvUrl")}
            <input data-nav dir="ltr" value={form.xmltvUrl} onChange={(e) => setForm({ ...form, xmltvUrl: e.target.value })} placeholder="http://server/xmltv.xml" className="focus-ring mt-1 w-full rounded-xl border border-white/15 bg-[#0e1a2e] px-3 py-2 text-sm outline-none" />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" data-nav onClick={() => setModal(null)} className="focus-ring rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-white/75">{t("cancel")}</button>
            <button type="button" data-nav onClick={saveModal} className="focus-ring rounded-xl bg-[var(--accent)] px-5 py-2 text-sm font-black text-black hover:brightness-110">{t("save")}</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)} title={t("deleteSub")}>
        <p className="mb-4 text-sm text-white/70">{t("deleteSubConfirm")}</p>
        <div className="flex justify-end gap-2">
          <button type="button" data-nav onClick={() => setConfirmDel(null)} className="focus-ring rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-white/75">{t("no")}</button>
          <button type="button" data-nav onClick={() => { if (confirmDel) api.deleteSub(confirmDel.id).then(() => { setConfirmDel(null); refreshSubs(); }); }} className="focus-ring rounded-xl bg-rose-500 px-4 py-2 text-sm font-black text-white">{t("yes")}</button>
        </div>
      </Modal>
    </div>
  );
}
