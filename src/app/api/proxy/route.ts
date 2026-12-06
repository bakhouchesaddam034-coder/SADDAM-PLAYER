import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function rewriteManifest(text: string, baseUrl: string, selfBase: string): string {
  const resolve = (u: string) => {
    const trimmed = u.trim();
    if (!trimmed) return trimmed;
    if (trimmed.startsWith("data:")) return trimmed;
    const abs = new URL(trimmed, baseUrl).toString();
    return `${selfBase}${encodeURIComponent(abs)}`;
  };
  return text
    .split(/\r?\n/)
    .map((line) => {
      if (!line.trim()) return line;
      if (line.startsWith("#")) {
        if (line.includes('URI="') || line.includes('uri="')) {
          return line.replace(/(URI|uri)="([^"]+)"/g, (_m, k, v) => `${k}="${resolve(v)}"`);
        }
        return line;
      }
      return resolve(line);
    })
    .join("\n");
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const target = url.searchParams.get("url");
  if (!target || !/^https?:\/\//i.test(target)) {
    return NextResponse.json({ error: "BAD_URL" }, { status: 400 });
  }
  const selfBase = `${url.origin}/api/proxy?url=`;
  const headers: Record<string, string> = { "user-agent": "SaddamPlayer/1.0" };
  const range = req.headers.get("range");
  if (range) headers.range = range;

  let upstream: Response;
  try {
    upstream = await fetch(target, { headers, cache: "no-store", redirect: "follow" });
  } catch {
    return NextResponse.json({ error: "UPSTREAM_FAIL" }, { status: 502 });
  }
  if (!upstream.ok && upstream.status !== 206) {
    return NextResponse.json({ error: `HTTP_${upstream.status}` }, { status: 502 });
  }

  const ctype = upstream.headers.get("content-type") || "application/octet-stream";
  const isManifest = /mpegurl|mpeg-url/i.test(ctype) || /\.m3u8(\?|$)/i.test(target);

  const outHeaders = new Headers();
  outHeaders.set("access-control-allow-origin", "*");
  outHeaders.set("cache-control", "no-store");

  if (isManifest) {
    const text = await upstream.text();
    const body = text.startsWith("#EXTM3U") ? rewriteManifest(text, target, selfBase) : text;
    outHeaders.set("content-type", ctype.includes("mpegurl") ? ctype : "application/vnd.apple.mpegurl");
    return new Response(body, { status: upstream.status, headers: outHeaders });
  }

  outHeaders.set("content-type", ctype);
  const len = upstream.headers.get("content-length");
  if (len) outHeaders.set("content-length", len);
  const cr = upstream.headers.get("content-range");
  if (cr) outHeaders.set("content-range", cr);
  outHeaders.set("accept-ranges", upstream.headers.get("accept-ranges") || "bytes");
  return new Response(upstream.body, { status: upstream.status, headers: outHeaders });
}
