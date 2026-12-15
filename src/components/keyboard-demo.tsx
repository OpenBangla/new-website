"use client";

import { useTheme } from "fumadocs-ui/provider/base";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Theme = "light" | "dark";

const demo = `${process.env.NEXT_PUBLIC_BASE_PATH}/media/openbangla-keyboard`;
const themes: Theme[] = ["light", "dark"];

export function KeyboardDemo() {
  const { resolvedTheme } = useTheme();
  const playersRef = useRef<Record<Theme, HTMLVideoElement | null>>({ light: null, dark: null });
  const visibleRef = useRef<Theme | null>(null);
  const [visibleTheme, setVisibleTheme] = useState<Theme | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!resolvedTheme) return;

    const targetTheme: Theme = resolvedTheme === "dark" ? "dark" : "light";
    const otherTheme: Theme = targetTheme === "dark" ? "light" : "dark";
    const target = playersRef.current[targetTheme];
    // Only the visible player has a position/play state worth inheriting;
    // a standby player's currentSrc is set before anything has loaded.
    const other = visibleRef.current ? playersRef.current[otherTheme] : null;
    if (!target || visibleRef.current === targetTheme) return;
    const targetPlayer: HTMLVideoElement = target;

    let cancelled = false;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function swap() {
      if (cancelled) return;
      const resume = other ? !other.paused : !motion.matches;
      visibleRef.current = targetTheme;
      setVisibleTheme(targetTheme);
      if (resume) void targetPlayer.play().catch(() => {});
      else targetPlayer.pause();
      other?.pause();
    }

    function seekThenSwap() {
      if (cancelled) return;
      const position = other ? other.currentTime : 0;
      if (!position || Math.abs(targetPlayer.currentTime - position) < 1 / 60) swap();
      else {
        targetPlayer.addEventListener("seeked", swap, { once: true });
        targetPlayer.currentTime = position;
      }
    }

    // Keep the current frame on screen until the incoming theme can show the
    // same position, then crossfade instead of flashing the poster/blank.
    if (targetPlayer.readyState >= 2) seekThenSwap();
    else {
      targetPlayer.preload = "auto";
      targetPlayer.addEventListener("loadeddata", seekThenSwap, { once: true });
      targetPlayer.load();
    }

    function onMotionChange() {
      if (motion.matches && visibleRef.current) playersRef.current[visibleRef.current]?.pause();
    }
    motion.addEventListener("change", onMotionChange);

    return () => {
      cancelled = true;
      targetPlayer.removeEventListener("loadeddata", seekThenSwap);
      targetPlayer.removeEventListener("seeked", swap);
      motion.removeEventListener("change", onMotionChange);
    };
  }, [resolvedTheme]);

  function togglePlayback() {
    const player = visibleRef.current ? playersRef.current[visibleRef.current] : null;
    if (!player) return;
    if (player.paused) {
      if (player.currentTime === 0 && player.readyState === 0) player.load();
      void player.play().catch(() => {});
    } else player.pause();
  }

  return (
    <figure className="border-fd-border relative aspect-video overflow-hidden rounded-2xl border">
      {themes.map((theme) => (
        <video
          key={theme}
          ref={(el) => {
            playersRef.current[theme] = el;
          }}
          aria-label="OpenBangla Keyboard typing demo"
          aria-hidden={visibleTheme !== theme}
          className={`absolute inset-0 h-full w-full transition-opacity duration-200 motion-reduce:transition-none ${
            visibleTheme === theme ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
          width={1920}
          height={1080}
          muted
          loop
          playsInline
          preload="none"
          poster={`${demo}-${theme}.webp`}
          onPlay={() => {
            if (visibleRef.current === theme) setPlaying(true);
          }}
          onPause={() => {
            if (visibleRef.current === theme) setPlaying(false);
          }}
        >
          <source
            src={`${demo}-${theme}-av1-1080p60.webm`}
            type='video/webm; codecs="av01.0.09M.08"'
          />
          <source src={`${demo}-${theme}-vp9-1080p60.webm`} type='video/webm; codecs="vp9"' />
        </video>
      ))}
      <button
        type="button"
        aria-label={playing ? "Pause typing demo" : "Play typing demo"}
        className="absolute bottom-2 left-2 z-10 grid size-8 cursor-pointer place-items-center rounded-full bg-black/65 text-white hover:bg-black/85 focus-visible:outline-2 focus-visible:outline-offset-2 sm:bottom-3 sm:left-3 sm:size-9"
        onClick={togglePlayback}
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
      </button>
      <figcaption className="sr-only">
        Typing “ami banglay likhi.” in Avro Phonetic and “ami baxlay likhi.” in Khipro Classic
        produces the same sentence, <span lang="bn">আমি বাংলায় লিখি।</span> The demo also shows word
        and emoji suggestions for <span lang="bn">শুভ সকাল ☀️</span> and autocorrect turning
        “openbangla keyboard” into <span lang="bn">ওপেনবাংলা কিবোর্ড</span>.
      </figcaption>
    </figure>
  );
}
