// SADDAM PLAYER — server-side IPTV integration helpers (Xtream Codes API + M3U/M3U8)

export type SubRow = {
  id: number;
  name: string;
  type: string;
  baseUrl: string;
  username: string;
  password: string;
  playlistUrl: string;
  xmltvUrl: string;
};

export function normalizeServer(url: string): string {
  let u = (url || "").trim();
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = "http://" + u;
  return u.replace(/\/+$/, "");
}

export async function xtreamApi(
  sub: SubRow,
  action: string,
  extra: Record<string, string> = {},
  timeoutMs = 25000
): Promise<any> {
  const base = normalizeServer(sub.baseUrl);
  if (!base) throw new Error("MISSING_SERVER");
  const qs = new URLSearchParams({ username: sub.username, password: sub.password, action, ...extra });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${base}/player_api.php?${qs.toString()}`, {
      signal: ctrl.signal,
      headers: { "user-agent": "SaddamPlayer/1.0" },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP_${res.status}`);
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new Error("BAD_RESPONSE");
    }
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Smart-paste: accepts a full Xtream "line"/code such as
 *   http://host:port/get.php?username=U&password=P&type=m3u_plus&output=ts
 *   http://host:port/username/password/
 *   http://host:port/get.php?username=U&password=P&type=m3u&output=m3u8  (playlist)
 * and splits it into server / username / password (+ playlist url when relevant).
 */
export function parseXtreamLine(raw: string): { baseUrl: string; username: string; password: string; playlistUrl: string; m3u: boolean } {
  let u = (raw || "").trim();
  const out = { baseUrl: "", username: "", password: "", playlistUrl: "", m3u: false };
  if (!u) return out;
  if (!/^https?:\/\//i.test(u)) u = "http://" + u;
  let url: URL;
  try {
    url = new URL(u);
  } catch {
    return out;
  }
  const qs = url.searchParams;
  const hasCreds = qs.has("username") && qs.has("password");
  const isGetPhp = /get\.php$/i.test(url.pathname) || qs.has("type") || qs.has("output");
  if (hasCreds) {
    out.username = qs.get("username") || "";
    out.password = qs.get("password") || "";
    out.baseUrl = url.origin;
    if (/m3u/i.test(qs.get("type") || "") || /\.m3u8?$/i.test(url.pathname)) {
      out.m3u = true;
      out.playlistUrl = u;
    }
    return out;
  }
  // host/user/pass[/...] form
  const segs = url.pathname.split("/").filter(Boolean);
  if (segs.length >= 2 && !isGetPhp) {
    out.username = decodeURIComponent(segs[0]);
    out.password = decodeURIComponent(segs[1]);
    out.baseUrl = url.origin;
    return out;
  }
  // plain playlist url
  if (/\.m3u8?(\?|$)/i.test(u) || /type=m3u/i.test(u)) {
    out.m3u = true;
    out.playlistUrl = u;
    out.baseUrl = url.origin;
    return out;
  }
  out.baseUrl = url.origin || u.replace(/\/+$/, "");
  return out;
}

export async function testConnection(sub: SubRow): Promise<{ ok: boolean; message: string; info?: any }> {
  if (sub.type === "m3u") {
    const url = sub.playlistUrl || sub.baseUrl;
    if (!url) return { ok: false, message: "MISSING_PLAYLIST" };
    try {
      const res = await fetch(url, { headers: { "user-agent": "SaddamPlayer/1.0" }, cache: "no-store" });
      if (!res.ok) return { ok: false, message: `HTTP_${res.status}` };
      const head = (await res.text()).slice(0, 400);
      if (!head.includes("#EXTM3U")) return { ok: false, message: "NOT_M3U" };
      return { ok: true, message: "OK" };
    } catch (e: any) {
      return { ok: false, message: e?.name === "AbortError" ? "TIMEOUT" : "NETWORK" };
    }
  }
  try {
    const data = await xtreamApi(sub, "", {}, 15000);
    const info = data?.user_info;
    if (!info) return { ok: false, message: "BAD_RESPONSE" };
    if (info.auth === 0 || info.status === "Disabled" || info.status === "Banned")
      return { ok: false, message: "AUTH_FAILED", info };
    return { ok: true, message: "OK", info: data };
  } catch (e: any) {
    return { ok: false, message: e?.name === "AbortError" ? "TIMEOUT" : "NETWORK" };
  }
}

export type ParsedEntry = {
  name: string;
  icon: string;
  group: string;
  url: string;
  id: string;
  epgId: string;
  catchup: string;
  catchupSource: string;
  timeshift: string;
  tvArchive: number;
};

export function parseM3U(text: string): ParsedEntry[] {
  const lines = text.split(/\r?\n/);
  const out: ParsedEntry[] = [];
  let cur: Partial<ParsedEntry> | null = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#EXTINF")) {
      const attrs: Record<string, string> = {};
      const re = /([a-zA-Z0-9_-]+)="([^"]*)"/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(line))) attrs[m[1].toLowerCase()] = m[2];
      const nameIdx = line.lastIndexOf(",");
      cur = {
        name: nameIdx >= 0 ? line.slice(nameIdx + 1).trim() : "",
        icon: attrs["tvg-logo"] || "",
        group: attrs["group-title"] || "",
        epgId: attrs["tvg-id"] || "",
        catchup: attrs["catchup"] || "",
        catchupSource: attrs["catchup-source"] || "",
        timeshift: attrs["timeshift"] || "",
        tvArchive: attrs["catchup"] || attrs["timeshift"] ? 1 : 0,
      };
    } else if (!line.startsWith("#") && cur) {
      out.push({
        name: cur.name || line.split("/").pop() || "stream",
        icon: cur.icon || "",
        group: cur.group || "",
        url: line,
        id: String(out.length + 1),
        epgId: cur.epgId || "",
        catchup: cur.catchup || "",
        catchupSource: cur.catchupSource || "",
        timeshift: cur.timeshift || "",
        tvArchive: cur.tvArchive || 0,
      });
      cur = null;
    }
  }
  return out;
}

export function qualityFromName(name: string): string {
  const n = name.toUpperCase();
  if (n.includes("4K") || n.includes("UHD")) return "4K";
  if (n.includes("FHD") || n.includes("1080")) return "FHD";
  if (n.includes("HD") || n.includes("720")) return "HD";
  if (/\bSD\b/.test(n) || n.includes("480")) return "SD";
  return "";
}

export function isRadioEntry(name: string, group: string, url: string): boolean {
  const g = group.toLowerCase();
  const n = name.toLowerCase();
  return (
    g.includes("radio") ||
    n.includes("radio") ||
    /\.(mp3|aac|ogg|m4a)(\?|$)/i.test(url)
  );
}

// ---- stream URL builders (Xtream) ----
export function liveStreamUrl(sub: SubRow, streamId: string, ext: "m3u8" | "ts" = "m3u8"): string {
  const base = normalizeServer(sub.baseUrl);
  return `${base}/live/${encodeURIComponent(sub.username)}/${encodeURIComponent(sub.password)}/${streamId}.${ext}`;
}
export function movieStreamUrl(sub: SubRow, id: string, container: string): string {
  const base = normalizeServer(sub.baseUrl);
  const ext = container || "mp4";
  return `${base}/movie/${encodeURIComponent(sub.username)}/${encodeURIComponent(sub.password)}/${id}.${ext}`;
}
export function seriesStreamUrl(sub: SubRow, id: string, container: string): string {
  const base = normalizeServer(sub.baseUrl);
  const ext = container || "mp4";
  return `${base}/series/${encodeURIComponent(sub.username)}/${encodeURIComponent(sub.password)}/${id}.${ext}`;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}
export function utcStamp(d: Date): string {
  return `UTC:${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}:${pad(
    d.getUTCHours()
  )}-${pad(d.getUTCMinutes())}`;
}

export function catchupUrl(
  sub: SubRow,
  ch: { xtreamId: string; streamUrl: string; catchup: string; catchupSource: string; timeshift: string },
  startEpoch: number,
  durationMin: number
): string {
  const base = normalizeServer(sub.baseUrl);
  const start = new Date(startEpoch * 1000);
  const durSec = Math.max(60, durationMin * 60);
  if (ch.catchupSource) {
    let src = ch.catchupSource;
    const startUnix = String(startEpoch);
    const endUnix = String(startEpoch + durSec);
    const utc = `${start.getUTCFullYear()}${pad(start.getUTCMonth() + 1)}${pad(start.getUTCDate())}${pad(
      start.getUTCHours()
    )}${pad(start.getUTCMinutes())}`;
    src = src
      .replace(/\$\{start\}/g, startUnix)
      .replace(/\$\{end\}/g, endUnix)
      .replace(/\$\{duration\}/g, String(durSec))
      .replace(/\$\{offset\}/g, utc)
      .replace(/\{start\}/g, startUnix)
      .replace(/\{end\}/g, endUnix)
      .replace(/\{duration\}/g, String(durSec))
      .replace(/\{offset\}/g, utc);
    if (!src.includes("{") && !src.includes("$")) return src;
  }
  if (sub.type === "xtream" && ch.xtreamId) {
    return `${base}/streaming/timeshift.php?username=${encodeURIComponent(sub.username)}&password=${encodeURIComponent(
      sub.password
    )}&streamId=${encodeURIComponent(ch.xtreamId)}&start=${utcStamp(start)}&duration=${durationMin}`;
  }
  // generic flussonic / xtream compatible fallbacks
  if (ch.streamUrl) {
    const sep = ch.streamUrl.includes("?") ? "&" : "?";
    return `${ch.streamUrl}${sep}utc=${startEpoch}&duration=${durSec}`;
  }
  return "";
}

// ---- EPG parsing ----
export function parseXtreamDate(s: string, fallbackTs?: string): number {
  if (fallbackTs && /^\d+$/.test(fallbackTs)) return parseInt(fallbackTs, 10);
  // "2026-01-05 20:00:00" assumed server-local; treat as UTC
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(s || "");
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) / 1000;
  return 0;
}

export function parseXmltvDate(s: string): number {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-]\d{4})?/.exec(s || "");
  if (!m) return 0;
  const base = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
  if (m[7]) {
    const sign = m[7][0] === "-" ? -1 : 1;
    const off = (parseInt(m[7].slice(1, 3), 10) * 60 + parseInt(m[7].slice(3, 5), 10)) * 60000 * sign;
    return (base - off) / 1000;
  }
  return base / 1000;
}

export type XmltvProgramme = { channel: string; title: string; desc: string; category: string; start: number; end: number };

export function parseXmltv(xml: string, wanted: Set<string>): XmltvProgramme[] {
  const out: XmltvProgramme[] = [];
  const re = /<programme[^>]*start="([^"]+)"[^>]*stop="([^"]+)"[^>]*channel="([^"]+)"[^>]*>([\s\S]*?)<\/programme>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const channel = m[3];
    if (!wanted.has(channel)) continue;
    const body = m[4];
    const title = /<title[^>]*>([\s\S]*?)<\/title>/.exec(body)?.[1] || "";
    const desc = /<desc[^>]*>([\s\S]*?)<\/desc>/.exec(body)?.[1] || "";
    const category = /<category[^>]*>([\s\S]*?)<\/category>/.exec(body)?.[1] || "";
    out.push({
      channel,
      title: decodeXml(title).trim(),
      desc: decodeXml(desc).trim(),
      category: decodeXml(category).trim(),
      start: parseXmltvDate(m[1]),
      end: parseXmltvDate(m[2]),
    });
    if (out.length > 40000) break;
  }
  return out;
}

export function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&");
}
