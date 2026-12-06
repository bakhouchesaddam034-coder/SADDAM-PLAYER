import { NextResponse } from "next/server";
import { db } from "@/db";
import { favorites, history, appSettings, downloads } from "@/db/schema";
import { eq, and, desc, inArray } from "drizzle-orm";

export const dynamic = "force-dynamic";

async function getSettings() {
  let [row] = await db.select().from(appSettings).limit(1);
  if (!row) {
    [row] = await db.insert(appSettings).values({}).returning();
  }
  return row;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const kind = url.searchParams.get("kind") || "settings";
  if (kind === "settings") return NextResponse.json({ item: await getSettings() });
  if (kind === "favorites") {
    const list = url.searchParams.get("list");
    const type = url.searchParams.get("type");
    const conds = [];
    if (list) conds.push(eq(favorites.listName, list));
    if (type) conds.push(eq(favorites.itemType, type));
    const items = await db
      .select()
      .from(favorites)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(favorites.createdAt));
    return NextResponse.json({ items });
  }
  if (kind === "history") {
    const type = url.searchParams.get("type");
    const items = type
      ? await db.select().from(history).where(eq(history.itemType, type)).orderBy(desc(history.updatedAt)).limit(200)
      : await db.select().from(history).orderBy(desc(history.updatedAt)).limit(200);
    return NextResponse.json({ items });
  }
  if (kind === "downloads") {
    const items = await db.select().from(downloads).orderBy(desc(downloads.createdAt));
    return NextResponse.json({ items });
  }
  return NextResponse.json({ error: "BAD_KIND" }, { status: 400 });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, any>;
  const action = String(body.action || "");

  if (action === "favAdd") {
    const row = await db
      .insert(favorites)
      .values({
        itemType: String(body.itemType),
        itemId: Number(body.itemId),
        listName: String(body.listName || "main"),
        name: String(body.name || ""),
        meta: (body.meta || {}) as any,
      })
      .onConflictDoNothing()
      .returning();
    return NextResponse.json({ item: row[0] || null, ok: true });
  }
  if (action === "favRemove") {
    await db
      .delete(favorites)
      .where(
        body.listName
          ? and(eq(favorites.itemType, String(body.itemType)), eq(favorites.itemId, Number(body.itemId)), eq(favorites.listName, String(body.listName)))
          : and(eq(favorites.itemType, String(body.itemType)), eq(favorites.itemId, Number(body.itemId)))
      );
    return NextResponse.json({ ok: true });
  }
  if (action === "favMove") {
    await db
      .update(favorites)
      .set({ listName: String(body.toList) })
      .where(and(eq(favorites.itemType, String(body.itemType)), eq(favorites.itemId, Number(body.itemId)), eq(favorites.listName, String(body.fromList))));
    return NextResponse.json({ ok: true });
  }
  if (action === "histSave") {
    await db
      .insert(history)
      .values({
        itemType: String(body.itemType),
        itemId: Number(body.itemId),
        subId: Number(body.subId || 0),
        name: String(body.name || ""),
        poster: String(body.poster || ""),
        streamUrl: String(body.streamUrl || ""),
        positionSec: Number(body.positionSec || 0),
        durationSec: Number(body.durationSec || 0),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [history.itemType, history.itemId],
        set: {
          name: String(body.name || ""),
          poster: String(body.poster || ""),
          streamUrl: String(body.streamUrl || ""),
          positionSec: Number(body.positionSec || 0),
          durationSec: Number(body.durationSec || 0),
          updatedAt: new Date(),
        },
      });
    return NextResponse.json({ ok: true });
  }
  if (action === "histDelete") {
    await db.delete(history).where(and(eq(history.itemType, String(body.itemType)), eq(history.itemId, Number(body.itemId))));
    return NextResponse.json({ ok: true });
  }
  if (action === "histClear") {
    await db.delete(history);
    return NextResponse.json({ ok: true });
  }
  if (action === "setSave") {
    const cur = await getSettings();
    const patch: Record<string, any> = {};
    for (const k of [
      "lang",
      "theme",
      "preferredQuality",
      "proxyMode",
      "subtitleLang",
    ]) {
      if (body[k] !== undefined) patch[k] = String(body[k]);
    }
    for (const k of ["simpleHome", "keyHelp", "autoRetry", "advancedMode", "introEnabled", "soundEnabled"]) {
      if (body[k] !== undefined) patch[k] = !!body[k];
    }
    const [row] = await db.update(appSettings).set(patch).where(eq(appSettings.id, cur.id)).returning();
    return NextResponse.json({ item: row });
  }
  if (action === "dlAdd") {
    const [row] = await db
      .insert(downloads)
      .values({
        subId: Number(body.subId || 0),
        vodId: Number(body.vodId || 0),
        name: String(body.name || ""),
        poster: String(body.poster || ""),
        url: String(body.url || ""),
        status: "queued",
      })
      .returning();
    return NextResponse.json({ item: row });
  }
  if (action === "dlUpdate") {
    const patch: Record<string, any> = {};
    if (body.status !== undefined) patch.status = String(body.status);
    if (body.bytes !== undefined) patch.bytes = Number(body.bytes);
    if (body.totalBytes !== undefined) patch.totalBytes = Number(body.totalBytes);
    await db.update(downloads).set(patch).where(eq(downloads.id, Number(body.id)));
    return NextResponse.json({ ok: true });
  }
  if (action === "dlDelete") {
    await db.delete(downloads).where(inArray(downloads.id, (body.ids as number[]) || [Number(body.id)]));
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "BAD_ACTION" }, { status: 400 });
}
