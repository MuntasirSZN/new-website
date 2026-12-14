"use client";

import { useTheme } from "fumadocs-ui/provider/base";
import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";

const demo = `${process.env.NEXT_PUBLIC_BASE_PATH}/media/openbangla-keyboard`;

function loadThemeVideo(player: HTMLVideoElement, autoplay: boolean) {
  // Browsers need load() to reselect a codec after <source> URLs change.
  const position = player.currentTime;
  const resume = player.currentSrc ? !player.paused : autoplay;
  if (!resume && position === 0) return;
  if (position > 0) player.preload = "auto";
  player.load();
  function restorePosition() {
    player.currentTime = position;
  }
  if (position > 0) player.addEventListener("loadedmetadata", restorePosition, { once: true });
  if (resume) void player.play().catch(() => {});
  return () => player.removeEventListener("loadedmetadata", restorePosition);
}

export function KeyboardDemo() {
  const { resolvedTheme } = useTheme();
  const [player, setPlayer] = useState<HTMLVideoElement | null>(null);
  // Wait for hydration before requesting a theme-specific poster or video.
  const source =
    player && resolvedTheme ? `${demo}-${resolvedTheme === "dark" ? "dark" : "light"}` : undefined;
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!player || !source) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const cleanup = loadThemeVideo(player, !motion.matches);

    function onChange() {
      if (motion.matches) player?.pause();
    }

    motion.addEventListener("change", onChange);
    return () => {
      cleanup?.();
      motion.removeEventListener("change", onChange);
    };
  }, [player, source]);

  function togglePlayback() {
    if (!player) return;
    if (player.paused) {
      if (player.currentTime === 0) player.load();
      void player.play().catch(() => {});
    } else player.pause();
  }

  return (
    <figure className="border-fd-border relative overflow-hidden rounded-2xl border">
      <video
        ref={setPlayer}
        aria-label="OpenBangla Keyboard typing demo"
        className="aspect-video w-full"
        width={1920}
        height={1080}
        muted
        loop
        playsInline
        preload="none"
        poster={source ? `${source}.webp` : undefined}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      >
        {source && (
          <>
            <source src={`${source}-av1-1080p60.webm`} type='video/webm; codecs="av01.0.09M.08"' />
            <source src={`${source}-vp9-1080p60.webm`} type='video/webm; codecs="vp9"' />
          </>
        )}
      </video>
      <button
        type="button"
        aria-label={playing ? "Pause typing demo" : "Play typing demo"}
        className="absolute bottom-2 left-2 grid size-8 cursor-pointer place-items-center rounded-full bg-black/65 text-white hover:bg-black/85 focus-visible:outline-2 focus-visible:outline-offset-2 sm:bottom-3 sm:left-3 sm:size-9"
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
