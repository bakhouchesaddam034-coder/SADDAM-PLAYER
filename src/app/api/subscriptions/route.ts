import { NextResponse } from "next/server";
import { db } from "@/db";
import { subscriptions, channels, vodItems } from "@/db/schema";
import { eq, sql, asc } from "drizzle-orm";
import { normalizeServer } from "@/lib/xtream";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await db
    .select({
      id: subscriptions.id,
      name: subscriptions.name,
      type: subscriptions.type,
      baseUrl: subscriptions.baseUrl,
      username: subscriptions.username,
      password: subscriptions.password,
      playlistUrl: subscriptions.playlistUrl,
      xmltvUrl: subscriptions.xmltvUrl,
      isActive: subscriptions.isActive,
      expiryDate: subscriptions.expiryDate,
      maxConnections: subscriptions.maxConnections,
      info: subscriptions.info,
      lastSync: subscriptions.lastSync,
      createdAt: subscriptions.createdAt,
      liveCount: sql<number>`(select count(*)::int from ${channels} where ${channels.subId} = ${subscriptions.id} and ${channels.kind} = 'live')`,
      radioCount: sql<number>`(select count(*)::int from ${channels} where ${channels.subId} = ${subscriptions.id} and ${channels.kind} = 'radio')`,
      movieCount: sql<number>`(select count(*)::int from ${vodItems} where ${vodItems.subId} = ${subscriptions.id} and ${vodItems.kind} = 'movie')`,
      seriesCount: sql<number>`(select count(*)::int from ${vodItems} where ${vodItems.subId} = ${subscriptions.id} and ${vodItems.kind} = 'series')`,
    })
    .from(subscriptions)
    .orderBy(asc(subscriptions.id));
  return NextResponse.json({ items: rows });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, any>;
  const type = body.type === "m3u" ? "m3u" : "xtream";
  const name = String(body.name || "").trim() || (type === "m3u" ? "M3U Playlist" : "Xtream Server");
  const baseUrl = normalizeServer(String(body.baseUrl || ""));
  const playlistUrl = String(body.playlistUrl || "").trim();
  if (type === "xtream" && (!baseUrl || !body.username || !body.password)) {
    return NextResponse.json({ error: "INCOMPLETE" }, { status: 400 });
  }
  if (type === "m3u" && !playlistUrl && !baseUrl) {
    return NextResponse.json({ error: "INCOMPLETE" }, { status: 400 });
  }
  const [row] = await db
    .insert(subscriptions)
    .values({
      name,
      type,
      baseUrl,
      username: String(body.username || ""),
      password: String(body.password || ""),
      playlistUrl,
      xmltvUrl: String(body.xmltvUrl || "").trim(),
      isActive: true,
    })
    .returning();
  return NextResponse.json({ item: row });
}
