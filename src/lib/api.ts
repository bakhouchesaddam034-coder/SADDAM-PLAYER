// SADDAM PLAYER — client API client & shared types

export type Sub = {
  id: number;
  name: string;
  type: string;
  baseUrl: string;
  username: string;
  password: string;
  playlistUrl: string;
  xmltvUrl: string;
  isActive: boolean;
  expiryDate: string;
  maxConnections: string;
  info: any;
  lastSync: string | null;
  liveCount?: number;
  radioCount?: number;
  movieCount?: number;
  seriesCount?: number;
};

export type Category = { id: number; xtreamId: string; name: string; count?: number };

export type Channel = {
  id: number;
  subId: number;
  categoryId: number | null;
  kind: string;
  xtreamId: string;
  name: string;
  icon: string;
  streamUrl: string;
  quality: string;
  epgId: string;
  catchup: string;
  catchupSource: string;
  timeshift: string;
  tvArchive: number;
};

export type Vod = {
  id: number;
  subId: number;
  categoryId: number | null;
  kind: string;
  xtreamId: string;
  name: string;
  poster: string;
  backdrop: string;
  rating: string;
  year: string;
  genre: string;
  country: string;
  plot: string;
  container: string;
  addedAt: string;
  streamUrl: string;
};

export type Episode = { id: string; num: number; title: string; plot: string; poster: string; duration: string; url: string };
export type Season = { season: number; episodes: Episode[] };

export type EpgProgramme = { id: number; title: string; description: string; category: string; start: number; end: number };

export type FavItem = { id: number; itemType: string; itemId: number; listName: string; name: string; meta: any };
export type HistItem = {
  id: number;
  itemType: string;
  itemId: number;
  subId: number;
  name: string;
  poster: string;
  streamUrl: string;
  positionSec: number;
  durationSec: number;
  updatedAt: string;
};

export type Settings = {
  id: number;
  lang: string;
  theme: string;
  simpleHome: boolean;
  keyHelp: boolean;
  preferredQuality: string;
  autoRetry: boolean;
  proxyMode: string;
  subtitleLang: string;
  advancedMode: boolean;
  introEnabled: boolean;
  soundEnabled: boolean;
};

export type DownloadItem = {
  id: number;
  subId: number;
  vodId: number;
  name: string;
  poster: string;
  url: string;
  status: string;
  bytes: number;
  totalBytes: number;
};

async function j<T = any>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error || `HTTP_${res.status}`);
  }
  return res.json();
}

export const api = {
  subs: () => fetch("/api/subscriptions").then((r) => j<{ items: Sub[] }>(r)),
  addSub: (body: any) => fetch("/api/subscriptions", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } }).then((r) => j(r)),
  updateSub: (id: number, body: any) => fetch(`/api/subscriptions/${id}`, { method: "PATCH", body: JSON.stringify(body), headers: { "content-type": "application/json" } }).then((r) => j(r)),
  deleteSub: (id: number) => fetch(`/api/subscriptions/${id}`, { method: "DELETE" }).then((r) => j(r)),
  testSub: (id: number) => fetch(`/api/subscriptions/${id}`, { method: "POST", body: JSON.stringify({ action: "test" }), headers: { "content-type": "application/json" } }).then((r) => j(r)),
  syncSub: (id: number) => fetch(`/api/subscriptions/${id}`, { method: "POST", body: JSON.stringify({ action: "sync" }), headers: { "content-type": "application/json" } }).then((r) => j(r)),

  categories: (kind: string, sub?: number) => fetch(`/api/browse?type=categories&kind=${kind}${sub ? `&sub=${sub}` : ""}`).then((r) => j<{ items: Category[] }>(r)),
  channels: (p: { kind?: string; cat?: string | number; q?: string; limit?: number; offset?: number; sub?: number }) =>
    fetch(`/api/browse?type=channels&kind=${p.kind || "live"}&cat=${p.cat ?? "all"}&q=${encodeURIComponent(p.q || "")}&limit=${p.limit || 500}&offset=${p.offset || 0}${p.sub ? `&sub=${p.sub}` : ""}`).then((r) => j<{ items: Channel[]; total: number }>(r)),
  vod: (p: { kind?: string; cat?: string | number; q?: string; sort?: string; year?: string; country?: string; provider?: string; limit?: number; offset?: number; sub?: number }) => {
    const q = new URLSearchParams({ type: "vod", kind: p.kind || "movie", cat: String(p.cat ?? "all"), q: p.q || "", sort: p.sort || "newest", year: p.year || "", country: p.country || "", provider: p.provider || "", limit: String(p.limit || 60), offset: String(p.offset || 0) });
    if (p.sub) q.set("sub", String(p.sub));
    return fetch(`/api/browse?${q}`).then((r) => j<{ items: Vod[]; total: number; facets: { years: string[]; countries: string[] } }>(r));
  },
  vodInfo: (id: number) => fetch(`/api/browse?type=vodinfo&id=${id}`).then((r) => j<{ item: Vod; streamUrl: string; info: any }>(r)),
  seriesInfo: (id: number) => fetch(`/api/browse?type=seriesinfo&id=${id}`).then((r) => j<{ item: Vod; seasons: Season[]; info: any }>(r)),
  epg: (channel: number) => fetch(`/api/browse?type=epg&channel=${channel}`).then((r) => j<{ now: EpgProgramme | null; next: EpgProgramme | null; list: EpgProgramme[] }>(r)),
  archive: (channel: number, date: string) => fetch(`/api/browse?type=archive&channel=${channel}&date=${date}`).then((r) => j<{ items: EpgProgramme[]; supported: boolean }>(r)),
  home: (sub?: number) => fetch(`/api/browse?type=home${sub ? `&sub=${sub}` : ""}`).then((r) => j<any>(r)),
  search: (q: string) => fetch(`/api/search?q=${encodeURIComponent(q)}`).then((r) => j<{ channels: Channel[]; movies: Vod[]; series: Vod[]; radio: Channel[] }>(r)),

  settings: () => fetch("/api/userdata?kind=settings").then((r) => j<{ item: Settings }>(r)),
  saveSettings: (patch: any) => fetch("/api/userdata", { method: "POST", body: JSON.stringify({ action: "setSave", ...patch }), headers: { "content-type": "application/json" } }).then((r) => j(r)),

  favs: (p?: { list?: string; type?: string }) => fetch(`/api/userdata?kind=favorites${p?.list ? `&list=${p.list}` : ""}${p?.type ? `&type=${p.type}` : ""}`).then((r) => j<{ items: FavItem[] }>(r)),
  favAdd: (body: { itemType: string; itemId: number; listName?: string; name: string; meta?: any }) => fetch("/api/userdata", { method: "POST", body: JSON.stringify({ action: "favAdd", ...body }), headers: { "content-type": "application/json" } }).then((r) => j(r)),
  favRemove: (itemType: string, itemId: number, listName?: string) => fetch("/api/userdata", { method: "POST", body: JSON.stringify({ action: "favRemove", itemType, itemId, listName }), headers: { "content-type": "application/json" } }).then((r) => j(r)),
  favMove: (itemType: string, itemId: number, fromList: string, toList: string) => fetch("/api/userdata", { method: "POST", body: JSON.stringify({ action: "favMove", itemType, itemId, fromList, toList }), headers: { "content-type": "application/json" } }).then((r) => j(r)),

  history: (type?: string) => fetch(`/api/userdata?kind=history${type ? `&type=${type}` : ""}`).then((r) => j<{ items: HistItem[] }>(r)),
  histSave: (body: any) => fetch("/api/userdata", { method: "POST", body: JSON.stringify({ action: "histSave", ...body }), headers: { "content-type": "application/json" } }).then((r) => j(r)),
  histDelete: (itemType: string, itemId: number) => fetch("/api/userdata", { method: "POST", body: JSON.stringify({ action: "histDelete", itemType, itemId }), headers: { "content-type": "application/json" } }).then((r) => j(r)),
  histClear: () => fetch("/api/userdata", { method: "POST", body: JSON.stringify({ action: "histClear" }), headers: { "content-type": "application/json" } }).then((r) => j(r)),

  downloads: () => fetch("/api/userdata?kind=downloads").then((r) => j<{ items: DownloadItem[] }>(r)),
  dlAdd: (body: any) => fetch("/api/userdata", { method: "POST", body: JSON.stringify({ action: "dlAdd", ...body }), headers: { "content-type": "application/json" } }).then((r) => j(r)),
  dlUpdate: (body: any) => fetch("/api/userdata", { method: "POST", body: JSON.stringify({ action: "dlUpdate", ...body }), headers: { "content-type": "application/json" } }).then((r) => j(r)),
  dlDelete: (ids: number[]) => fetch("/api/userdata", { method: "POST", body: JSON.stringify({ action: "dlDelete", ids }), headers: { "content-type": "application/json" } }).then((r) => j(r)),
};

// ---- stream URL helpers ----
export function channelStreamUrl(sub: Sub | null, ch: Channel, ext: "m3u8" | "ts" = "m3u8"): string {
  if (!sub) return ch.streamUrl;
  if (sub.type === "m3u" || !ch.xtreamId || /^m3u_/.test(ch.xtreamId)) return ch.streamUrl;
  const base = sub.baseUrl.replace(/\/+$/, "");
  return `${base}/live/${encodeURIComponent(sub.username)}/${encodeURIComponent(sub.password)}/${ch.xtreamId}.${ext}`;
}

export function catchupUrlFor(sub: Sub | null, ch: Channel, startEpoch: number, durationMin: number): string {
  const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
  const start = new Date(startEpoch * 1000);
  const utc = `UTC:${start.getUTCFullYear()}-${pad(start.getUTCMonth() + 1)}-${pad(start.getUTCDate())}:${pad(start.getUTCHours())}-${pad(start.getUTCMinutes())}`;
  if (ch.catchupSource) {
    const durSec = Math.max(60, durationMin * 60);
    return ch.catchupSource
      .replace(/\$\{start\}|\{start\}/g, String(startEpoch))
      .replace(/\$\{end\}|\{end\}/g, String(startEpoch + durSec))
      .replace(/\$\{duration\}|\{duration\}/g, String(durSec));
  }
  if (sub && sub.type === "xtream" && ch.xtreamId && !/^m3u_/.test(ch.xtreamId)) {
    const base = sub.baseUrl.replace(/\/+$/, "");
    return `${base}/streaming/timeshift.php?username=${encodeURIComponent(sub.username)}&password=${encodeURIComponent(sub.password)}&streamId=${encodeURIComponent(ch.xtreamId)}&start=${utc}&duration=${durationMin}`;
  }
  if (ch.streamUrl) {
    const sep = ch.streamUrl.includes("?") ? "&" : "?";
    return `${ch.streamUrl}${sep}utc=${startEpoch}&duration=${Math.max(60, durationMin * 60)}`;
  }
  return "";
}

export function proxyWrap(url: string, mode: string): string {
  if (mode === "direct" || !url) return url;
  if (mode === "always") return `/api/proxy?url=${encodeURIComponent(url)}`;
  return url; // auto: try direct, fallback handled by player
}

export function fmtTime(epochSec: number, lang: string): string {
  try {
    return new Date(epochSec * 1000).toLocaleTimeString(lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-FR" : "en-GB", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}
export function fmtDate(epochSec: number, lang: string): string {
  try {
    return new Date(epochSec * 1000).toLocaleDateString(lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-FR" : "en-GB", { weekday: "long", day: "numeric", month: "long" });
  } catch {
    return "";
  }
}
export function fmtBytes(n: number): string {
  if (!n) return "0 B";
  const u = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(n) / Math.log(1024)), 3);
  return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${u[i]}`;
}
export function fmtClock(d: Date, lang: string): string {
  return d.toLocaleTimeString(lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-FR" : "en-GB", { hour: "2-digit", minute: "2-digit" });
}
