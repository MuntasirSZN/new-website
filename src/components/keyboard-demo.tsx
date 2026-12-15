"use client";

import { useTheme } from "fumadocs-ui/provider/base";
import { Pause, Play } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";

type Theme = "light" | "dark";

const demo = `${process.env.NEXT_PUBLIC_BASE_PATH}/media/openbangla-keyboard`;
const themes: Theme[] = ["light", "dark"];
// The page's theme class selects a single background image before hydration.
const posterStyle = {
  "--poster-light": `url(${demo}-light.webp)`,
  "--poster-dark": `url(${demo}-dark.webp)`,
} as CSSProperties;

export function KeyboardDemo() {
  const { resolvedTheme } = useTheme();
  const playersRef = useRef<Record<Theme, HTMLVideoElement | null>>({ light: null, dark: null });
  const [visibleTheme, setVisibleTheme] = useState<Theme | null>(null);
  const [playing, setPlaying] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);

  // A theme switch fires both play and pause. Read the pair's final state.
  function syncPlayback() {
    setPlaying(themes.some((theme) => playersRef.current[theme]?.paused === false));
  }

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function onMotionChange() {
      if (motion.matches) themes.forEach((theme) => playersRef.current[theme]?.pause());
    }
    motion.addEventListener("change", onMotionChange);
    return () => motion.removeEventListener("change", onMotionChange);
  }, []);

  useEffect(() => {
    if (!resolvedTheme) return;

    const theme = resolvedTheme === "dark" ? "dark" : "light";
    if (visibleTheme === theme) return;
    const target = playersRef.current[theme];
    const current = visibleTheme && playersRef.current[visibleTheme];
    if (!target) return;

    // Select the player without loading video until the visitor presses Play.
    if (!current || (current.paused && current.currentTime === 0)) {
      setVisibleTheme(theme);
      return;
    }

    const swap = () => {
      setVisibleTheme(theme);
      if (!current.paused) void target.play().catch(syncPlayback);
      current.pause();
    };

    const seekThenSwap = () => {
      const position = current.currentTime;
      if (Math.abs(target.currentTime - position) < 1 / 60) swap();
      else {
        target.addEventListener("seeked", swap, { once: true });
        target.currentTime = position;
      }
    };

    // Keep the current frame visible until the incoming video has caught up.
    if (target.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) seekThenSwap();
    else {
      target.preload = "auto";
      target.addEventListener("loadeddata", seekThenSwap, { once: true });
      target.load();
    }

    return () => {
      target.removeEventListener("loadeddata", seekThenSwap);
      target.removeEventListener("seeked", swap);
    };
  }, [resolvedTheme, visibleTheme]);

  function togglePlayback() {
    const player = visibleTheme && playersRef.current[visibleTheme];
    if (!player) return;
    if (player.paused) void player.play().catch(syncPlayback);
    else player.pause();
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
          className="absolute inset-0 h-full w-full transition-opacity duration-200 aria-[hidden=true]:opacity-0 motion-reduce:transition-none"
          width={1920}
          height={1080}
          muted
          loop
          playsInline
          preload="none"
          onPlaying={() => setHasPlayed(true)}
          onPlay={syncPlayback}
          onPause={syncPlayback}
        >
          <source
            src={`${demo}-${theme}-av1-1080p60.webm`}
            type='video/webm; codecs="av01.0.09M.08"'
          />
          <source src={`${demo}-${theme}-vp9-1080p60.webm`} type='video/webm; codecs="vp9"' />
        </video>
      ))}
      {!hasPlayed && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-(image:--poster-light) bg-cover bg-center dark:bg-(image:--poster-dark)"
          style={posterStyle}
        />
      )}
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
