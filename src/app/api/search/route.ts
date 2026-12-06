import { NextResponse } from "next/server";
import { db } from "@/db";
import { subscriptions, channels, vodItems } from "@/db/schema";
import { eq, and, ilike, asc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  if (q.length < 2) return NextResponse.json({ channels: [], movies: [], series: [], radio: [] });
  const subParam = url.searchParams.get("sub");
  let sub;
  if (subParam) {
    [sub] = await db.select().from(subscriptions).where(eq(subscriptions.id, Number(subParam)));
  } else {
    [sub] = await db.select().from(subscriptions).where(eq(subscriptions.isActive, true)).limit(1);
    if (!sub) [sub] = await db.select().from(subscriptions).limit(1);
  }
  if (!sub) return NextResponse.json({ channels: [], movies: [], series: [], radio: [] });
  const like = `%${q}%`;
  const [ch, mv, sr, rd] = await Promise.all([
    db.select().from(channels).where(and(eq(channels.subId, sub.id), eq(channels.kind, "live"), ilike(channels.name, like))).orderBy(asc(channels.name)).limit(25),
    db.select().from(vodItems).where(and(eq(vodItems.subId, sub.id), eq(vodItems.kind, "movie"), ilike(vodItems.name, like))).limit(25),
    db.select().from(vodItems).where(and(eq(vodItems.subId, sub.id), eq(vodItems.kind, "series"), ilike(vodItems.name, like))).limit(25),
    db.select().from(channels).where(and(eq(channels.subId, sub.id), eq(channels.kind, "radio"), ilike(channels.name, like))).limit(25),
  ]);
  return NextResponse.json({ channels: ch, movies: mv, series: sr, radio: rd });
}
