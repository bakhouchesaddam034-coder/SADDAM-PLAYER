"use client";
import Hls from "hls.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useApp } from "@/lib/appctx";
import { Icon, Badge, ChannelLogo, Spinner } from "./ui";

type Props = {
  open: boolean;
  title: string;
  url: string;
  kind: "live" | "vod";
  poster?: string;
  icon?: string;
  resumeSec?: number;
  onClose: () => void;
  onProgress?: (pos: number, dur: number) => void;
  onPrev?: () => void;
  onNext?: () => void;
};

function fmtT(s: number): string {
  if (!isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  const p = (n: number) => (n < 10 ? `0${n}` : String(n));
  return h ? `${h}:${p(m)}:${p(sec)}` : `${m}:${p(sec)}`;
}

export default function Player({ open, title, url, kind, poster, icon, resumeSec = 0, onClose, onProgress, onPrev, onNext }: Props) {
  const { t } = useI18n();
  const { settings } = useApp();
  const videoRef = useRef<HTMLVideoElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimer = useRef<number | null>(null);
  const lastReport = useRef(0);
  const resumed = useRef(false);
  const proxiedOnce = useRef(false);
  const recovered = useRef(false);

  const [status, setStatus] = useState<"loading" | "playing" | "paused" | "error">("loading");
  const [errMsg, setErrMsg] = useState("");
  const [showUi, setShowUi] = useState(true);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);
  const [menu, setMenu] = useState<"" | "quality" | "audio" | "subs">("");
  const [levels, setLevels] = useState<{ i: number; h: number; label: string }[]>([]);
  const [curLevel, setCurLevel] = useState(-1);
  const [audioTracks, setAudioTracks] = useState<{ id: number; name: string }[]>([]);
  const [curAudio, setCurAudio] = useState(0);
  const [subTracks, setSubTracks] = useState<{ id: number; name: string }[]>([]);
  const [curSub, setCurSub] = useState(-1);
  const [retryNonce, setRetryNonce] = useState(0);

  const proxyMode = settings?.proxyMode || "auto";
  const autoRetry = settings?.autoRetry !== false;
  const prefQuality = settings?.preferredQuality || "auto";

  const proxied = (u: string) => `/api/proxy?url=${encodeURIComponent(u)}`;

  const attach = useCallback(
    (source: string, useProxy: boolean) => {
      const video = videoRef.current;
      if (!video) return;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.removeAttribute("src");
      video.load();
      setLevels([]);
      setAudioTracks([]);
      setSubTracks([]);
      setStatus("loading");
      setErrMsg("");
      const finalUrl = useProxy ? proxied(source) : source;
      const isHls = /\.m3u8($|\?)/i.test(source) || kind === "live";

      const onErrorNative = () => {
        if (!useProxy && proxyMode !== "direct") {
          proxiedOnce.current = true;
          attach(source, true);
        } else {
          setStatus("error");
          setErrMsg(t("streamError"));
        }
      };
      video.addEventListener("error", onErrorNative, { once: true });

      if (isHls && Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          manifestLoadingMaxRetry: autoRetry ? 4 : 1,
          fragLoadingMaxRetry: autoRetry ? 8 : 2,
          levelLoadingMaxRetry: autoRetry ? 4 : 1,
          fragLoadingRetryDelay: 1200,
        });
        hlsRef.current = hls;
        hls.loadSource(finalUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          setLevels(hls.levels.map((l, i) => ({ i, h: l.height || 0, label: l.height ? `${l.height}p` : `${Math.round((l.bitrate || 0) / 1000)}kbps` })));
          if (prefQuality !== "auto") {
            const target = Number(prefQuality);
            let best = -1;
            let bestDiff = Infinity;
            hls.levels.forEach((l, i) => {
              const d = Math.abs((l.height || 0) - target);
              if (d < bestDiff) {
                bestDiff = d;
                best = i;
              }
            });
            hls.currentLevel = best;
            setCurLevel(best);
          }
          video.play().catch(() => setStatus("paused"));
        });
        hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => setAudioTracks(hls.audioTracks.map((a, id) => ({ id, name: a.name || a.lang || `Track ${id + 1}` }))));
        hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () => setSubTracks(hls.subtitleTracks.map((s, id) => ({ id, name: s.name || s.lang || `Sub ${id + 1}` }))));
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (!data.fatal) return;
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered.current) {
            recovered.current = true;
            hls.recoverMediaError();
            return;
          }
          if (!useProxy && proxyMode !== "direct" && !proxiedOnce.current) {
            proxiedOnce.current = true;
            attach(source, true);
            return;
          }
          if (autoRetry && data.type === Hls.ErrorTypes.NETWORK_ERROR && proxiedOnce.current) {
            setStatus("loading");
            setErrMsg(t("reconnecting"));
            window.setTimeout(() => hls.startLoad(), 1500);
            return;
          }
          setStatus("error");
          setErrMsg(t("streamError"));
        });
      } else if (isHls && video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = finalUrl;
        video.play().catch(() => setStatus("paused"));
      } else {
        video.src = finalUrl;
        video.play().catch(() => setStatus("paused"));
      }
    },
    [kind, proxyMode, autoRetry, prefQuality, t]
  );

  useEffect(() => {
    if (!open || !url) return;
    proxiedOnce.current = false;
    recovered.current = false;
    resumed.current = false;
    attach(url, proxyMode === "always");
    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      const v = videoRef.current;
      if (v) {
        v.pause();
        v.removeAttribute("src");
        v.load();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, url, retryNonce]);

  // UI auto-hide
  useEffect(() => {
    if (!showUi) return;
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (status === "playing" && !menu) setShowUi(false);
    }, 3600);
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, [showUi, status, menu, pos]);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  }, []);

  const seekBy = useCallback((d: number) => {
    const v = videoRef.current;
    if (!v || !isFinite(v.duration)) return;
    v.currentTime = Math.max(0, Math.min(v.duration - 1, v.currentTime + d));
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = wrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen?.().catch(() => {});
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "SELECT") return;
      switch (e.key) {
        case " ":
        case "k":
          e.preventDefault();
          togglePlay();
          setShowUi(true);
          break;
        case "ArrowUp":
          if (menu) return;
          e.preventDefault();
          setVolume((v) => Math.min(1, v + 0.1));
          setShowUi(true);
          break;
        case "ArrowDown":
          if (menu) return;
          e.preventDefault();
          setVolume((v) => Math.max(0, v - 0.1));
          setShowUi(true);
          break;
        case "ArrowRight":
          e.preventDefault();
          if (kind === "vod") seekBy(10);
          else onNext?.();
          setShowUi(true);
          break;
        case "ArrowLeft":
          e.preventDefault();
          if (kind === "vod") seekBy(-10);
          else onPrev?.();
          setShowUi(true);
          break;
        case "m":
          setMuted((m) => !m);
          setShowUi(true);
          break;
        case "f":
          toggleFullscreen();
          break;
        case "Escape":
          if (menu) setMenu("");
          else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
          else onClose();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, kind, menu, onClose, onPrev, onNext, togglePlay, seekBy, toggleFullscreen]);

  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.volume = volume;
      v.muted = muted;
    }
  }, [volume, muted]);

  if (!open) return null;

  return (
    <div ref={wrapRef} className="fixed inset-0 z-[90] bg-black" onMouseMove={() => setShowUi(true)} onClick={() => setShowUi(true)}>
      <video
        ref={videoRef}
        className="h-full w-full bg-black object-contain"
        playsInline
        poster={poster || undefined}
        onPlaying={() => {
          setStatus("playing");
          setErrMsg("");
        }}
        onPlay={() => setStatus((s) => (s === "error" ? s : "playing"))}
        onPause={() => setStatus("paused")}
        onWaiting={() => setStatus("loading")}
        onLoadedMetadata={(e) => {
          setDur(e.currentTarget.duration || 0);
          if (!resumed.current && resumeSec > 15 && kind === "vod" && isFinite(e.currentTarget.duration)) {
            e.currentTarget.currentTime = resumeSec;
            resumed.current = true;
          }
        }}
        onTimeUpdate={(e) => {
          setPos(e.currentTarget.currentTime);
          if (kind === "vod" && onProgress) {
            const now = Date.now();
            if (now - lastReport.current > 5000) {
              lastReport.current = now;
              onProgress(e.currentTarget.currentTime, e.currentTarget.duration || 0);
            }
          }
        }}
        onClick={(e) => {
          e.stopPropagation();
          togglePlay();
          setShowUi(true);
        }}
      />

      {status === "loading" && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/40">
          <Spinner size={44} />
          <p className="text-sm text-white/70">{errMsg || t("buffering")}</p>
        </div>
      )}
      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/80 p-6 text-center">
          <span className="text-rose-400"><Icon name="alert" size={44} /></span>
          <p className="max-w-md text-sm text-white/80">{errMsg || t("streamError")}</p>
          <div className="flex gap-2">
            <button type="button" data-nav onClick={() => setRetryNonce((n) => n + 1)} className="focus-ring rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold text-black">
              {t("retry")}
            </button>
            <button type="button" data-nav onClick={onClose} className="focus-ring rounded-lg border border-white/20 px-4 py-2 text-sm text-white/80">
              {t("close")}
            </button>
          </div>
        </div>
      )}

      {/* top bar */}
      <div className={`absolute inset-x-0 top-0 flex items-center gap-3 bg-gradient-to-b from-black/85 to-transparent px-4 py-3 transition-opacity ${showUi ? "opacity-100" : "opacity-0"}`}>
        <button type="button" data-nav onClick={onClose} className="focus-ring rounded-lg bg-black/50 p-2 text-white/85 hover:bg-black/70" aria-label={t("back")}>
          <Icon name="chevL" size={20} />
        </button>
        {icon && <ChannelLogo src={icon} name={title} size={34} />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-white sm:text-base">{title}</p>
        </div>
        {kind === "live" && (
          <Badge tone="pink" className="px-2 py-1">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" /> {t("live")}
          </Badge>
        )}
      </div>

      {/* center play state */}
      {status === "paused" && !showUi && (
        <button type="button" className="absolute inset-0 flex items-center justify-center" onClick={togglePlay} aria-label={t("play")}>
          <span className="rounded-full bg-black/50 p-6 text-white"><Icon name="play" size={40} filled /></span>
        </button>
      )}

      {/* bottom controls */}
      <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-4 pb-3 pt-8 transition-opacity ${showUi ? "opacity-100" : "opacity-0"}`} onClick={(e) => e.stopPropagation()}>
        {kind === "vod" && (
          <input
            type="range"
            data-nav
            min={0}
            max={dur || 0}
            step={1}
            value={pos}
            onChange={(e) => {
              const v = videoRef.current;
              if (v) v.currentTime = Number(e.target.value);
              setPos(Number(e.target.value));
            }}
            className="sp-range mb-2 w-full"
            aria-label="seek"
          />
        )}
        <div className="flex flex-wrap items-center gap-2 text-white">
          <button type="button" data-nav onClick={togglePlay} className="focus-ring rounded-lg bg-white/10 p-2 hover:bg-white/20" aria-label={t("play")}>
            <Icon name={status === "playing" ? "pause" : "play"} size={20} filled={status !== "playing"} />
          </button>
          {onPrev && (
            <button type="button" data-nav onClick={onPrev} className="focus-ring rounded-lg bg-white/10 p-2 hover:bg-white/20" aria-label={t("prev")}>
              <Icon name="prev" size={18} filled />
            </button>
          )}
          {onNext && (
            <button type="button" data-nav onClick={onNext} className="focus-ring rounded-lg bg-white/10 p-2 hover:bg-white/20" aria-label={t("next")}>
              <Icon name="next" size={18} filled />
            </button>
          )}
          <button type="button" data-nav onClick={() => setMuted((m) => !m)} className="focus-ring rounded-lg bg-white/10 p-2 hover:bg-white/20" aria-label={t("mute")}>
            <Icon name={muted || volume === 0 ? "volumeX" : "volume"} size={18} />
          </button>
          <input
            type="range"
            data-nav
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => {
              setVolume(Number(e.target.value));
              setMuted(Number(e.target.value) === 0);
            }}
            className="sp-range w-24"
            aria-label={t("volume")}
          />
          <span className="min-w-[86px] text-xs tabular-nums text-white/75">
            {kind === "vod" ? `${fmtT(pos)} / ${fmtT(dur)}` : t("liveNow")}
          </span>
          <span className="flex-1" />
          {kind === "live" && levels.length > 0 && (
            <div className="relative">
              <button type="button" data-nav onClick={() => setMenu(menu === "quality" ? "" : "quality")} className="focus-ring rounded-lg bg-white/10 px-2.5 py-2 text-xs font-bold hover:bg-white/20">
                {t("quality")}: {curLevel === -1 ? t("auto") : levels.find((l) => l.i === curLevel)?.label || t("auto")}
              </button>
              {menu === "quality" && (
                <div className="absolute bottom-11 end-0 z-10 w-40 rounded-xl border border-white/15 bg-[#0c1524] p-1 shadow-xl">
                  <button type="button" data-nav onClick={() => { if (hlsRef.current) hlsRef.current.currentLevel = -1; setCurLevel(-1); setMenu(""); }} className="block w-full rounded-lg px-3 py-1.5 text-start text-xs hover:bg-white/10">
                    {t("auto")}
                  </button>
                  {levels.map((l) => (
                    <button key={l.i} type="button" data-nav onClick={() => { if (hlsRef.current) hlsRef.current.currentLevel = l.i; setCurLevel(l.i); setMenu(""); }} className="block w-full rounded-lg px-3 py-1.5 text-start text-xs hover:bg-white/10">
                      {l.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {audioTracks.length > 1 && (
            <div className="relative">
              <button type="button" data-nav onClick={() => setMenu(menu === "audio" ? "" : "audio")} className="focus-ring rounded-lg bg-white/10 p-2 hover:bg-white/20" aria-label={t("audioTrack")}>
                <Icon name="volume" size={18} />
              </button>
              {menu === "audio" && (
                <div className="absolute bottom-11 end-0 z-10 w-44 rounded-xl border border-white/15 bg-[#0c1524] p-1 shadow-xl">
                  {audioTracks.map((a) => (
                    <button key={a.id} type="button" data-nav onClick={() => { if (hlsRef.current) hlsRef.current.audioTrack = a.id; setCurAudio(a.id); setMenu(""); }} className={`block w-full rounded-lg px-3 py-1.5 text-start text-xs hover:bg-white/10 ${curAudio === a.id ? "text-[var(--accent)]" : ""}`}>
                      {a.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {subTracks.length > 0 && (
            <div className="relative">
              <button type="button" data-nav onClick={() => setMenu(menu === "subs" ? "" : "subs")} className="focus-ring rounded-lg bg-white/10 p-2 hover:bg-white/20" aria-label={t("subtitles")}>
                <Icon name="cc" size={18} />
              </button>
              {menu === "subs" && (
                <div className="absolute bottom-11 end-0 z-10 w-44 rounded-xl border border-white/15 bg-[#0c1524] p-1 shadow-xl">
                  <button type="button" data-nav onClick={() => { if (hlsRef.current) hlsRef.current.subtitleTrack = -1; setCurSub(-1); setMenu(""); }} className="block w-full rounded-lg px-3 py-1.5 text-start text-xs hover:bg-white/10">
                    {t("subtitlesOff")}
                  </button>
                  {subTracks.map((s) => (
                    <button key={s.id} type="button" data-nav onClick={() => { if (hlsRef.current) { hlsRef.current.subtitleTrack = s.id; } setCurSub(s.id); setMenu(""); }} className={`block w-full rounded-lg px-3 py-1.5 text-start text-xs hover:bg-white/10 ${curSub === s.id ? "text-[var(--accent)]" : ""}`}>
                      {s.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <button type="button" data-nav onClick={toggleFullscreen} className="focus-ring rounded-lg bg-white/10 p-2 hover:bg-white/20" aria-label={t("fullscreen")}>
            <Icon name="expand" size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
