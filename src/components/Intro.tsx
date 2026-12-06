"use client";
import { useEffect, useRef, useState } from "react";
import { Logo } from "./ui";
import { useI18n } from "@/lib/i18n";

function playIntroSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const AC: typeof AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.35, ctx.currentTime + 0.5);
    master.gain.setValueAtTime(0.35, ctx.currentTime + 2.1);
    master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 3.1);
    master.connect(ctx.destination);

    // whoosh: filtered noise sweep
    const len = ctx.sampleRate * 2.4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(220, ctx.currentTime);
    bp.frequency.exponentialRampToValueAtTime(3600, ctx.currentTime + 1.6);
    const ng = ctx.createGain();
    ng.gain.value = 0.5;
    noise.connect(bp).connect(ng).connect(master);
    noise.start();

    // sub thump
    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(70, ctx.currentTime + 0.85);
    sub.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 1.6);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, ctx.currentTime + 0.85);
    sg.gain.exponentialRampToValueAtTime(0.9, ctx.currentTime + 0.95);
    sg.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.0);
    sub.connect(sg).connect(master);
    sub.start(ctx.currentTime + 0.85);
    sub.stop(ctx.currentTime + 2.1);

    // shimmer chord
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = f;
      const g = ctx.createGain();
      const t0 = ctx.currentTime + 1.15 + i * 0.09;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
      o.connect(g).connect(master);
      o.start(t0);
      o.stop(t0 + 1.5);
    });
    window.setTimeout(() => ctx.close().catch(() => {}), 3400);
  } catch {
    /* audio unavailable */
  }
}

export default function Intro({ sound, onDone }: { sound: boolean; onDone: () => void }) {
  const { t } = useI18n();
  const [stage, setStage] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const doneRef = useRef(false);

  const finish = useRef(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setLeaving(true);
    window.setTimeout(onDone, 450);
  });

  useEffect(() => {
    playIntroSound(sound);
    const timers = [
      window.setTimeout(() => setStage(1), 150),
      window.setTimeout(() => setStage(2), 900),
      window.setTimeout(() => setStage(3), 1600),
      window.setTimeout(() => finish.current(), 3100),
    ];
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Escape" || e.key === " ") finish.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("keydown", onKey);
    };
  }, [sound]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-black transition-opacity duration-500 ${leaving ? "opacity-0" : "opacity-100"}`}
      onClick={() => finish.current()}
      role="presentation"
    >
      <div className={`transition-all duration-700 ${stage >= 1 ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}>
        <div className={stage >= 2 ? "sp-glow" : ""}>
          <Logo size={140} />
        </div>
      </div>
      <div className="mt-6 flex overflow-hidden">
        {"SADDAM PLAYER".split("").map((c, i) => (
          <span
            key={i}
            className={`text-3xl font-black tracking-[0.22em] text-transparent bg-clip-text bg-gradient-to-b from-[#ffe9a3] via-[#f7c81e] to-[#c98f00] transition-all duration-500 sm:text-4xl ${stage >= 3 ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}
            style={{ transitionDelay: `${i * 45}ms`, whiteSpace: "pre" }}
          >
            {c}
          </span>
        ))}
      </div>
      <p className={`mt-3 text-xs uppercase tracking-[0.4em] text-white/40 transition-opacity duration-700 ${stage >= 3 ? "opacity-100" : "opacity-0"}`}>
        IPTV • VOD • SERIES • EPG
      </p>
      <button type="button" className="focus-ring absolute bottom-8 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs text-white/60 hover:bg-white/10" onClick={() => finish.current()}>
        {t("skipIntro")} ⏭
      </button>
    </div>
  );
}
