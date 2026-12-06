import { NextResponse } from "next/server";
import { db } from "@/db";
import { subscriptions, categories, channels, vodItems, epgProgrammes, history } from "@/db/schema";
import { eq, and, ilike, asc, desc, sql, gte, lte, gt, inArray } from "drizzle-orm";
import { xtreamApi, movieStreamUrl, seriesStreamUrl, parseXtreamDate, type SubRow } from "@/lib/xtream";

export const dynamic = "force-dynamic";

const PROVIDERS: Record<string, string[]> = {
  netflix: ["netflix"],
  amazon: ["amazon", "prime"],
  disney: ["disney"],
  apple: ["apple"],
  hbo: ["hbo", "max"],
};

async function activeSub(subId?: string) {
  if (subId) {
    const [s] = await db.select().from(subscriptions).where(eq(subscriptions.id, Number(subId)));
    return s;
  }
  const [s] = await db.select().from(subscriptions).where(eq(subscriptions.isActive, true)).limit(1);
  if (s) return s;
  const [any] = await db.select().from(subscriptions).limit(1);
  return any;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const type = url.searchParams.get("type") || "home";
  const sub = await activeSub(url.searchParams.get("sub") || undefined);
  if (!sub) return NextResponse.json({ items: [], total: 0, noSub: true });
  const S = sub as SubRow & { id: number };

  if (type === "categories") {
    const kind = url.searchParams.get("kind") || "live";
    const rows = await db
      .select({
        id: categories.id,
        xtreamId: categories.xtreamId,
        name: categories.name,
        count:
          kind === "movie" || kind === "series"
            ? sql<number>`(select count(*)::int from ${vodItems} where ${vodItems.categoryId} = ${categories.id})`
            : sql<number>`(select count(*)::int from ${channels} where ${channels.categoryId} = ${categories.id})`,
      })
      .from(categories)
      .where(and(eq(categories.subId, S.id), eq(categories.kind, kind)))
      .orderBy(asc(categories.name));
    return NextResponse.json({ items: rows });
  }

  if (type === "channels") {
    const kind = url.searchParams.get("kind") || "live";
    const cat = url.searchParams.get("cat");
    const q = url.searchParams.get("q") || "";
    const limit = Math.min(Number(url.searchParams.get("limit") || 500), 2000);
    const offset = Number(url.searchParams.get("offset") || 0);
    const conds = [eq(channels.subId, S.id), eq(channels.kind, kind)];
    if (cat && cat !== "all") conds.push(eq(channels.categoryId, Number(cat)));
    if (q) conds.push(ilike(channels.name, `%${q}%`));
    const where = and(...conds);
    const [tot] = await db.select({ n: sql<number>`count(*)::int` }).from(channels).where(where);
    const items = await db
      .select()
      .from(channels)
      .where(where)
      .orderBy(asc(channels.name))
      .limit(limit)
      .offset(offset);
    return NextResponse.json({ items, total: tot?.n || 0 });
  }

  if (type === "vod") {
    const kind = url.searchParams.get("kind") || "movie";
    const cat = url.searchParams.get("cat");
    const q = url.searchParams.get("q") || "";
    const sort = url.searchParams.get("sort") || "newest";
    const year = url.searchParams.get("year") || "";
    const country = url.searchParams.get("country") || "";
    const provider = url.searchParams.get("provider") || "";
    const limit = Math.min(Number(url.searchParams.get("limit") || 60), 300);
    const offset = Number(url.searchParams.get("offset") || 0);

    const conds = [eq(vodItems.subId, S.id), eq(vodItems.kind, kind)];
    if (cat && cat !== "all" && cat !== "new") conds.push(eq(vodItems.categoryId, Number(cat)));
    if (q) conds.push(ilike(vodItems.name, `%${q}%`));
    if (year) conds.push(eq(vodItems.year, year));
    if (country) conds.push(eq(vodItems.country, country));
    if (provider && PROVIDERS[provider]) {
      const words = PROVIDERS[provider];
      const catRows = await db
        .select({ id: categories.id, name: categories.name })
        .from(categories)
        .where(and(eq(categories.subId, S.id), eq(categories.kind, kind)));
      const matchIds = catRows.filter((c) => words.some((w) => c.name.toLowerCase().includes(w))).map((c) => c.id);
      if (matchIds.length) conds.push(inArray(vodItems.categoryId, matchIds));
      else conds.push(sql`${vodItems.genre} ilike ${"%" + words[0] + "%"}`);
    }
    const where = and(...conds);
    const [tot] = await db.select({ n: sql<number>`count(*)::int` }).from(vodItems).where(where);
    const order =
      sort === "year"
        ? desc(vodItems.year)
        : sort === "rating"
        ? desc(sql`${vodItems.rating}::numeric`)
        : sort === "name"
        ? asc(vodItems.name)
        : sort === "newest"
        ? desc(sql`nullif(${vodItems.addedAt},'')::bigint`)
        : desc(vodItems.id);
    const items = await db.select().from(vodItems).where(where).orderBy(order).limit(limit).offset(offset);

    let facets: { years: string[]; countries: string[] } = { years: [], countries: [] };
    if (!cat || cat === "all") {
      const yr = await db
        .selectDistinct({ year: vodItems.year })
        .from(vodItems)
        .where(and(eq(vodItems.subId, S.id), eq(vodItems.kind, kind), sql`${vodItems.year} <> ''`))
        .orderBy(desc(vodItems.year))
        .limit(40);
      const co = await db
        .selectDistinct({ country: vodItems.country })
        .from(vodItems)
        .where(and(eq(vodItems.subId, S.id), eq(vodItems.kind, kind), sql`${vodItems.country} <> ''`))
        .limit(60);
      facets = { years: yr.map((r) => r.year), countries: co.map((r) => r.country) };
    }
    return NextResponse.json({ items, total: tot?.n || 0, facets });
  }

  if (type === "vodinfo") {
    const id = Number(url.searchParams.get("id"));
    const [item] = await db.select().from(vodItems).where(eq(vodItems.id, id));
    if (!item) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    let extra: any = null;
    if (S.type === "xtream" && item.kind === "movie") {
      extra = await xtreamApi(S, "get_vod_info", { vod_id: item.xtreamId }, 20000).catch(() => null);
    }
    const info = extra?.info;
    const streamUrl = S.type === "xtream" ? movieStreamUrl(S, item.xtreamId, item.container) : item.streamUrl;
    return NextResponse.json({
      item,
      streamUrl,
      info: {
        plot: info?.plot || item.plot,
        genre: info?.genre || item.genre,
        director: info?.director || "",
        cast: info?.cast || "",
        duration: info?.duration || "",
        backdrop: info?.backdrop_path?.[0] || item.backdrop,
        rating: info?.rating || item.rating,
        year: info?.releasedate ? String(info.releasedate).slice(0, 4) : item.year,
        country: info?.country || item.country,
      },
    });
  }

  if (type === "seriesinfo") {
    const id = Number(url.searchParams.get("id"));
    const [item] = await db.select().from(vodItems).where(eq(vodItems.id, id));
    if (!item) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    if (S.type !== "xtream") return NextResponse.json({ item, seasons: [] });
    const data = await xtreamApi(S, "get_series_info", { series_id: item.xtreamId }, 30000).catch(() => null);
    const seasonsMap: Record<string, any[]> = data?.episodes || {};
    const seasons = Object.keys(seasonsMap)
      .sort((a, b) => Number(a) - Number(b))
      .map((sn) => ({
        season: Number(sn),
        episodes: (seasonsMap[sn] || [])
          .slice()
          .sort((a: any, b: any) => Number(a.episode_num ?? 0) - Number(b.episode_num ?? 0))
          .map((e: any) => ({
            id: String(e.id),
            num: Number(e.episode_num ?? 0),
            title: String(e.title || `Episode ${e.episode_num}`),
            plot: String(e.plot || e.info?.plot || ""),
            poster: String(e.info?.movie_image || e.movie_image || item.poster),
            duration: String(e.info?.duration || ""),
            url: seriesStreamUrl(S, String(e.id), String(e.container_extension || "mp4")),
          })),
      }));
    return NextResponse.json({ item, seasons, info: data?.info || null });
  }

  if (type === "epg") {
    const chId = Number(url.searchParams.get("channel"));
    const [ch] = await db.select().from(channels).where(eq(channels.id, chId));
    if (!ch) return NextResponse.json({ now: null, next: null, list: [] });
    const nowSec = Math.floor(Date.now() / 1000);
    let list = await db
      .select()
      .from(epgProgrammes)
      .where(and(eq(epgProgrammes.subId, S.id), eq(epgProgrammes.epgId, ch.epgId), gte(epgProgrammes.end, nowSec)))
      .orderBy(asc(epgProgrammes.start))
      .limit(6);
    if (!list.length && S.type === "xtream" && ch.xtreamId && !/^m3u_/.test(ch.xtreamId)) {
      const data = await xtreamApi(S, "get_short_epg", { stream_id: ch.xtreamId, limit: "6" }, 15000).catch(() => null);
      const rows = Array.isArray(data?.epg_listings) ? data.epg_listings : [];
      list = rows.map((r: any, i: number) => ({
        id: i,
        subId: S.id,
        epgId: ch.epgId,
        title: String(r.title || ""),
        description: String(r.description || ""),
        category: String(r.category || ""),
        start: parseXtreamDate(String(r.start || ""), String(r.start_timestamp || "")),
        end: parseXtreamDate(String(r.end || ""), String(r.stop_timestamp || "")),
      }));
    }
    const now = list.find((p) => p.start <= nowSec && p.end > nowSec) || null;
    const next = list.find((p) => p.start > nowSec) || null;
    return NextResponse.json({ now, next, list, channel: ch });
  }

  if (type === "archive") {
    const chId = Number(url.searchParams.get("channel"));
    const date = url.searchParams.get("date") || new Date().toISOString().slice(0, 10);
    const [ch] = await db.select().from(channels).where(eq(channels.id, chId));
    if (!ch) return NextResponse.json({ items: [], supported: false });
    const supported = ch.tvArchive === 1 || !!ch.catchup || !!ch.catchupSource || !!ch.timeshift;
    const dayStart = Math.floor(new Date(date + "T00:00:00Z").getTime() / 1000);
    const dayEnd = dayStart + 86400;
    let items = await db
      .select()
      .from(epgProgrammes)
      .where(
        and(
          eq(epgProgrammes.subId, S.id),
          eq(epgProgrammes.epgId, ch.epgId),
          gte(epgProgrammes.start, dayStart),
          lte(epgProgrammes.start, dayEnd)
        )
      )
      .orderBy(asc(epgProgrammes.start))
      .limit(200);
    if (!items.length && S.type === "xtream" && ch.xtreamId && !/^m3u_/.test(ch.xtreamId)) {
      const data = await xtreamApi(S, "get_simple_data_table", { stream_id: ch.xtreamId, date }, 20000).catch(() => null);
      const rows = Array.isArray(data?.epg_listings) ? data.epg_listings : [];
      items = rows.map((r: any, i: number) => ({
        id: i,
        subId: S.id,
        epgId: ch.epgId,
        title: String(r.title || ""),
        description: String(r.description || ""),
        category: "",
        start: parseXtreamDate(String(r.start || ""), String(r.start_timestamp || "")),
        end: parseXtreamDate(String(r.end || ""), String(r.stop_timestamp || "")),
      }));
    }
    items = items.filter((p) => p.end < Math.floor(Date.now() / 1000));
    return NextResponse.json({ items, supported, channel: ch });
  }

  if (type === "home") {
    const [liveTot] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(channels)
      .where(and(eq(channels.subId, S.id), eq(channels.kind, "live")));
    const chans = await db
      .select()
      .from(channels)
      .where(and(eq(channels.subId, S.id), eq(channels.kind, "live")))
      .orderBy(asc(channels.id))
      .limit(14);
    const movies = await db
      .select()
      .from(vodItems)
      .where(and(eq(vodItems.subId, S.id), eq(vodItems.kind, "movie")))
      .orderBy(desc(sql`nullif(${vodItems.rating},'')::numeric`))
      .limit(14);
    const series = await db
      .select()
      .from(vodItems)
      .where(and(eq(vodItems.subId, S.id), eq(vodItems.kind, "series")))
      .limit(14);
    const cont = await db.select().from(history).orderBy(desc(history.updatedAt)).limit(10);
    return NextResponse.json({
      sub: { id: S.id, name: S.name },
      totals: { live: liveTot?.n || 0 },
      channels: chans,
      movies,
      series,
      continue: cont,
    });
  }

  return NextResponse.json({ error: "BAD_TYPE" }, { status: 400 });
}
