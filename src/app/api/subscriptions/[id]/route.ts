import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  subscriptions,
  categories,
  channels,
  vodItems,
  epgProgrammes,
  favorites,
  history,
  downloads,
} from "@/db/schema";
import { eq, and, inArray, or } from "drizzle-orm";
import {
  normalizeServer,
  testConnection,
  xtreamApi,
  parseM3U,
  qualityFromName,
  isRadioEntry,
  parseXmltv,
  parseXtreamLine,
  type SubRow,
} from "@/lib/xtream";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

async function getSub(id: number) {
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.id, id));
  return sub;
}

async function insertChunks<T extends Record<string, unknown>>(
  rows: T[],
  fn: (chunk: T[]) => Promise<unknown>,
  size = 400
) {
  for (let i = 0; i < rows.length; i += size) {
    await fn(rows.slice(i, i + size));
  }
}

async function runSync(sub: SubRow & { id: number }) {
  const counts = { live: 0, radio: 0, movie: 0, series: 0, cats: 0, epg: 0 };

  await db.delete(categories).where(eq(categories.subId, sub.id));
  await db.delete(channels).where(eq(channels.subId, sub.id));
  await db.delete(vodItems).where(eq(vodItems.subId, sub.id));

  let expiry = "";
  let maxConn = "";

  if (sub.type === "xtream") {
    const me = await xtreamApi(sub, "", {}, 20000).catch(() => null);
    if (me?.user_info) {
      expiry = me.user_info.exp_date ? String(me.user_info.exp_date) : "";
      maxConn = String(me.user_info.max_connections || "");
    }
    const [liveCats, vodCats, seriesCats, liveStreams, vodStreams, seriesList] = await Promise.all([
      xtreamApi(sub, "get_live_categories").catch(() => []),
      xtreamApi(sub, "get_vod_categories").catch(() => []),
      xtreamApi(sub, "get_series_categories").catch(() => []),
      xtreamApi(sub, "get_live_streams", {}, 60000).catch(() => []),
      xtreamApi(sub, "get_vod_streams", {}, 90000).catch(() => []),
      xtreamApi(sub, "get_series", {}, 90000).catch(() => []),
    ]);

    const catRows: { subId: number; kind: string; xtreamId: string; name: string }[] = [];
    const catNameById: Record<string, Record<string, string>> = { live: {}, movie: {}, series: {} };
    for (const c of Array.isArray(liveCats) ? liveCats : []) {
      catRows.push({ subId: sub.id, kind: "live", xtreamId: String(c.category_id), name: String(c.category_name || "") });
      catNameById.live[String(c.category_id)] = String(c.category_name || "");
    }
    for (const c of Array.isArray(vodCats) ? vodCats : []) {
      catRows.push({ subId: sub.id, kind: "movie", xtreamId: String(c.category_id), name: String(c.category_name || "") });
      catNameById.movie[String(c.category_id)] = String(c.category_name || "");
    }
    for (const c of Array.isArray(seriesCats) ? seriesCats : []) {
      catRows.push({ subId: sub.id, kind: "series", xtreamId: String(c.category_id), name: String(c.category_name || "") });
      catNameById.series[String(c.category_id)] = String(c.category_name || "");
    }
    await insertChunks(catRows, (ch) => db.insert(categories).values(ch));
    counts.cats = catRows.length;

    const insertedCats = await db.select().from(categories).where(eq(categories.subId, sub.id));
    const catIdBy: Record<string, Record<string, number>> = { live: {}, radio: {}, movie: {}, series: {} };
    for (const c of insertedCats) catIdBy[c.kind][c.xtreamId] = c.id;

    const chanRows: any[] = [];
    for (const s of Array.isArray(liveStreams) ? liveStreams : []) {
      const name = String(s.name || "");
      const catX = String(s.category_id || "");
      const groupName = catNameById.live[catX] || "";
      const kind = isRadioEntry(name, groupName, "") ? "radio" : "live";
      chanRows.push({
        subId: sub.id,
        categoryId: catIdBy[kind === "radio" ? "live" : "live"][catX] ?? null,
        kind,
        xtreamId: String(s.stream_id),
        name,
        icon: String(s.stream_icon || ""),
        streamUrl: "",
        quality: qualityFromName(name),
        epgId: String(s.epg_channel_id || ""),
        catchup: String(s.catchup || (s.tv_archive ? "default" : "")),
        catchupSource: String(s.catchup_source || ""),
        timeshift: String(s.timeshift || ""),
        tvArchive: Number(s.tv_archive || 0),
      });
      if (kind === "radio") counts.radio++;
      else counts.live++;
    }
    await insertChunks(chanRows, (ch) => db.insert(channels).values(ch));

    const vodRows: any[] = [];
    for (const s of Array.isArray(vodStreams) ? vodStreams : []) {
      vodRows.push({
        subId: sub.id,
        categoryId: catIdBy.movie[String(s.category_id || "")] ?? null,
        kind: "movie",
        xtreamId: String(s.stream_id),
        name: String(s.name || ""),
        poster: String(s.stream_icon || ""),
        backdrop: String(s.backdrop_path && Array.isArray(s.backdrop_path) ? s.backdrop_path[0] || "" : s.backdrop_path || ""),
        rating: String(s.rating || s.rating_5based ? s.rating_5based ? String(Number(s.rating_5based) * 2) : s.rating : ""),
        year: String(s.year || ""),
        genre: "",
        country: "",
        plot: String(s.plot || ""),
        container: String(s.container_extension || "mp4"),
        addedAt: String(s.added || ""),
      });
      counts.movie++;
    }
    for (const s of Array.isArray(seriesList) ? seriesList : []) {
      vodRows.push({
        subId: sub.id,
        categoryId: catIdBy.series[String(s.category_id || "")] ?? null,
        kind: "series",
        xtreamId: String(s.series_id),
        name: String(s.name || ""),
        poster: String(s.cover || ""),
        backdrop: String(s.backdrop_path && Array.isArray(s.backdrop_path) ? s.backdrop_path[0] || "" : ""),
        rating: String(s.rating || ""),
        year: String(s.year || ""),
        genre: String(s.genre || ""),
        country: "",
        plot: String(s.plot || ""),
        container: "",
        addedAt: "",
      });
      counts.series++;
    }
    await insertChunks(vodRows, (ch) => db.insert(vodItems).values(ch));
  } else {
    const url = sub.playlistUrl || sub.baseUrl;
    const res = await fetch(url, { headers: { "user-agent": "SaddamPlayer/1.0" }, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP_${res.status}`);
    const text = await res.text();
    const entries = parseM3U(text);
    const groups = new Map<string, string>(); // group -> kind
    for (const e of entries) {
      const g = e.group || "—";
      if (!groups.has(g)) {
        const radioish = /radio/i.test(g) || isRadioEntry(e.name, g, e.url);
        const movieish = /vod|movie|film|cinema|aflam/i.test(g) || /\.(mp4|mkv|avi|mov)(\?|$)/i.test(e.url);
        groups.set(g, radioish ? "radio" : movieish ? "movie" : "live");
      }
    }
    const catRows = [...groups.entries()].map(([g, kind], i) => ({
      subId: sub.id,
      kind,
      xtreamId: `m3u_${i}`,
      name: g,
    }));
    await insertChunks(catRows, (ch) => db.insert(categories).values(ch));
    counts.cats = catRows.length;
    const insertedCats = await db.select().from(categories).where(eq(categories.subId, sub.id));
    const catIdByName: Record<string, number> = {};
    for (const c of insertedCats) catIdByName[`${c.kind}|${c.name}`] = c.id;

    const chanRows: any[] = [];
    const vodRows: any[] = [];
    entries.forEach((e, i) => {
      const kind = groups.get(e.group || "—") || "live";
      if (kind === "movie") {
        vodRows.push({
          subId: sub.id,
          categoryId: catIdByName[`movie|${e.group || "—"}`] ?? null,
          kind: "movie",
          xtreamId: `m3u_${i}`,
          name: e.name,
          poster: e.icon,
          backdrop: "",
          rating: "",
          year: "",
          genre: e.group,
          country: "",
          plot: "",
          container: "",
          addedAt: "",
        });
        vodRows[vodRows.length - 1].streamUrl = e.url;
        counts.movie++;
      } else {
        chanRows.push({
          subId: sub.id,
          categoryId: catIdByName[`${kind}|${e.group || "—"}`] ?? null,
          kind,
          xtreamId: `m3u_${i}`,
          name: e.name,
          icon: e.icon,
          streamUrl: e.url,
          quality: qualityFromName(e.name),
          epgId: e.epgId,
          catchup: e.catchup,
          catchupSource: e.catchupSource,
          timeshift: e.timeshift,
          tvArchive: e.tvArchive,
        });
        if (kind === "radio") counts.radio++;
        else counts.live++;
      }
    });
    await insertChunks(chanRows, (ch) => db.insert(channels).values(ch));
    await insertChunks(vodRows, (ch) => db.insert(vodItems).values(ch));
  }

  // XMLTV EPG (optional)
  if (sub.xmltvUrl) {
    try {
      const res = await fetch(sub.xmltvUrl, { headers: { "user-agent": "SaddamPlayer/1.0" }, cache: "no-store" });
      if (res.ok) {
        const reader = res.body?.getReader();
        let xml = "";
        const decoder = new TextDecoder();
        const LIMIT = 24 * 1024 * 1024;
        if (reader) {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            xml += decoder.decode(value, { stream: true });
            if (xml.length > LIMIT) break;
          }
        }
        const chans = await db.select({ epgId: channels.epgId }).from(channels).where(eq(channels.subId, sub.id));
        const wanted = new Set(chans.map((c) => c.epgId).filter(Boolean));
        const progs = parseXmltv(xml, wanted);
        await db.delete(epgProgrammes).where(eq(epgProgrammes.subId, sub.id));
        await insertChunks(
          progs.slice(0, 30000).map((p) => ({
            subId: sub.id,
            epgId: p.channel,
            title: p.title,
            description: p.desc,
            category: p.category,
            start: p.start,
            end: p.end,
          })),
          (ch) => db.insert(epgProgrammes).values(ch)
        );
        counts.epg = progs.length;
      }
    } catch {
      // EPG is best-effort
    }
  }

  await db
    .update(subscriptions)
    .set({ lastSync: new Date(), expiryDate: expiry, maxConnections: maxConn, info: counts as any })
    .where(eq(subscriptions.id, sub.id));
  return counts;
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sub = await getSub(Number(id));
  if (!sub) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  return NextResponse.json({ item: sub });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sub = await getSub(Number(id));
  if (!sub) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as Record<string, any>;
  const patch: Record<string, any> = {};
  if (body.name !== undefined) patch.name = String(body.name);
  if (body.type !== undefined) patch.type = body.type === "m3u" ? "m3u" : "xtream";
  if (body.baseUrl !== undefined) {
    let bu = normalizeServer(String(body.baseUrl));
    const parsed = parseXtreamLine(String(body.baseUrl));
    if (parsed.username && parsed.password && !body.username) {
      patch.username = parsed.username;
      patch.password = parsed.password;
      if (parsed.baseUrl) bu = normalizeServer(parsed.baseUrl);
      if (parsed.m3u) {
        patch.type = "m3u";
        if (!body.playlistUrl) patch.playlistUrl = parsed.playlistUrl;
      }
    } else if (parsed.m3u && parsed.playlistUrl && !body.username) {
      patch.type = "m3u";
      if (!body.playlistUrl) patch.playlistUrl = parsed.playlistUrl;
    }
    patch.baseUrl = bu;
  }
  if (body.username !== undefined) patch.username = String(body.username);
  if (body.password !== undefined) patch.password = String(body.password);
  if (body.playlistUrl !== undefined) patch.playlistUrl = String(body.playlistUrl);
  if (body.xmltvUrl !== undefined) patch.xmltvUrl = String(body.xmltvUrl);
  if (body.isActive !== undefined) {
    patch.isActive = !!body.isActive;
    if (body.isActive) await db.update(subscriptions).set({ isActive: false });
  }
  const [row] = await db.update(subscriptions).set(patch).where(eq(subscriptions.id, sub.id)).returning();
  return NextResponse.json({ item: row });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const subId = Number(id);
  const chanIds = (await db.select({ id: channels.id }).from(channels).where(eq(channels.subId, subId))).map((r) => r.id);
  const vodIds = (await db.select({ id: vodItems.id }).from(vodItems).where(eq(vodItems.subId, subId))).map((r) => r.id);
  if (chanIds.length)
    await db.delete(favorites).where(and(inArray(favorites.itemType, ["channel", "radio"]), inArray(favorites.itemId, chanIds)));
  if (vodIds.length)
    await db.delete(favorites).where(and(inArray(favorites.itemType, ["movie", "series"]), inArray(favorites.itemId, vodIds)));
  if (chanIds.length)
    await db.delete(history).where(and(inArray(history.itemType, ["channel", "radio"]), inArray(history.itemId, chanIds)));
  if (vodIds.length)
    await db.delete(history).where(and(inArray(history.itemType, ["movie", "episode"]), inArray(history.itemId, vodIds)));
  await db.delete(epgProgrammes).where(eq(epgProgrammes.subId, subId));
  await db.delete(channels).where(eq(channels.subId, subId));
  await db.delete(vodItems).where(eq(vodItems.subId, subId));
  await db.delete(categories).where(eq(categories.subId, subId));
  await db.delete(downloads).where(eq(downloads.subId, subId));
  await db.delete(subscriptions).where(eq(subscriptions.id, subId));
  return NextResponse.json({ ok: true });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sub = await getSub(Number(id));
  if (!sub) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { action?: string };
  if (body.action === "test") {
    const result = await testConnection(sub);
    return NextResponse.json(result);
  }
  if (body.action === "sync") {
    try {
      const counts = await runSync(sub);
      return NextResponse.json({ ok: true, counts });
    } catch (e: any) {
      return NextResponse.json({ ok: false, error: e?.message || "SYNC_FAILED" }, { status: 502 });
    }
  }
  return NextResponse.json({ error: "BAD_ACTION" }, { status: 400 });
}
