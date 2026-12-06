"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, fmtBytes, type DownloadItem } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Badge, EmptyState, Icon, Spinner } from "@/components/ui";
import Player from "@/components/Player";

// ---- IndexedDB helpers (offline blob storage) ----
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("saddam-player", 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("files")) req.result.createObjectStore("files");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbPut(id: number, blob: Blob) {
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("files", "readwrite");
    tx.objectStore("files").put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
async function idbGet(id: number): Promise<Blob | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("files", "readonly");
    const r = tx.objectStore("files").get(id);
    r.onsuccess = () => resolve(r.result || null);
    r.onerror = () => reject(r.error);
  });
}
async function idbDel(id: number) {
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("files", "readwrite");
    tx.objectStore("files").delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export default function DownloadsPage() {
  const { t } = useI18n();
  const [items, setItems] = useState<DownloadItem[]>([]);
  const [progress, setProgress] = useState<Record<number, number>>({});
  const [playing, setPlaying] = useState<{ title: string; url: string; poster?: string } | null>(null);
  const running = useRef<Set<number>>(new Set());
  const itemsRef = useRef<DownloadItem[]>([]);
  itemsRef.current = items;

  const reload = useCallback(() => api.downloads().then((r) => setItems(r.items)).catch(() => {}), []);
  useEffect(() => {
    reload();
  }, [reload]);

  const startDownload = useCallback(
    async (item: DownloadItem) => {
      if (running.current.has(item.id)) return;
      running.current.add(item.id);
      await api.dlUpdate({ id: item.id, status: "downloading" });
      reload();
      try {
        const res = await fetch(`/api/proxy?url=${encodeURIComponent(item.url)}`);
        if (!res.ok || !res.body) throw new Error("HTTP_" + res.status);
        const total = Number(res.headers.get("content-length") || 0);
        if (total) await api.dlUpdate({ id: item.id, totalBytes: total });
        const reader = res.body.getReader();
        const chunks: BlobPart[] = [];
        let received = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value as BlobPart);
          received += value.byteLength;
          setProgress((p) => ({ ...p, [item.id]: total ? Math.round((received / total) * 100) : received }));
          if (received % (1024 * 1024 * 4) < value.byteLength) await api.dlUpdate({ id: item.id, bytes: received });
        }
        const blob = new Blob(chunks);
        await idbPut(item.id, blob);
        await api.dlUpdate({ id: item.id, status: "done", bytes: blob.size, totalBytes: blob.size });
      } catch {
        await api.dlUpdate({ id: item.id, status: "error" });
      } finally {
        running.current.delete(item.id);
        reload();
      }
    },
    [reload]
  );

  // auto-start queued
  useEffect(() => {
    items.filter((i) => i.status === "queued").forEach((i) => startDownload(i));
  }, [items, startDownload]);

  const playOffline = async (item: DownloadItem) => {
    const blob = await idbGet(item.id);
    if (!blob) return;
    setPlaying({ title: item.name, url: URL.createObjectURL(blob), poster: item.poster });
  };

  const remove = async (item: DownloadItem) => {
    await idbDel(item.id).catch(() => {});
    await api.dlDelete([item.id]);
    reload();
  };

  return (
    <div className="min-h-screen p-4 md:p-8">
      <h1 className="mb-1 flex items-center gap-2 text-2xl font-black"><Icon name="download" size={24} className="text-[var(--accent)]" /> {t("downloadsTitle")}</h1>
      <p className="mb-5 text-xs text-white/45">{t("downloadsNote")}</p>
      {items.length === 0 ? (
        <EmptyState icon="download" title={t("noDownloads")} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
              <span className="flex h-14 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-black/40">
                {item.poster ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.poster} alt="" className="h-full w-full object-cover" />
                ) : (
                  <Icon name="film" size={18} />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{item.name}</p>
                <div className="mt-1 flex items-center gap-2">
                  {item.status === "downloading" || item.status === "queued" ? (
                    <>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                        <span className="block h-full bg-[var(--accent)] transition-all" style={{ width: `${progress[item.id] || 0}%` }} />
                      </span>
                      <span className="text-[10px] tabular-nums text-white/55">{progress[item.id] || 0}%</span>
                    </>
                  ) : (
                    <span className="text-[11px] text-white/45">{fmtBytes(item.bytes)}</span>
                  )}
                </div>
              </div>
              {item.status === "done" && <Badge tone="green">{t("done")}</Badge>}
              {item.status === "error" && <Badge tone="pink">{t("dlError")}</Badge>}
              {item.status === "queued" && <Badge tone="gray">{t("queued")}</Badge>}
              {item.status === "downloading" && <Spinner size={16} />}
              {item.status === "done" && (
                <button type="button" data-nav onClick={() => playOffline(item)} className="focus-ring rounded-lg bg-[var(--accent)] p-2 text-black hover:brightness-110" aria-label={t("playOffline")}>
                  <Icon name="play" size={15} filled />
                </button>
              )}
              {item.status === "error" && (
                <button type="button" data-nav onClick={() => startDownload(item)} className="focus-ring rounded-lg border border-white/20 p-2 text-white/75 hover:bg-white/10" aria-label={t("retry")}>
                  <Icon name="refresh" size={15} />
                </button>
              )}
              <button type="button" data-nav onClick={() => remove(item)} className="focus-ring rounded-lg p-2 text-white/45 hover:text-rose-400" aria-label={t("delete")}>
                <Icon name="trash" size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
      {playing && <Player open title={playing.title} url={playing.url} kind="vod" poster={playing.poster} onClose={() => setPlaying(null)} />}
    </div>
  );
}
