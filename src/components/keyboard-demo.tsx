"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const demo = `${process.env.NEXT_PUBLIC_BASE_PATH}/media/openbangla-keyboard`;

export function KeyboardDemo() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const player = video.current;
    if (!player) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!motion.matches) void player.play().catch(() => {});

    function onChange() {
      if (motion.matches) player?.pause();
    }

    motion.addEventListener("change", onChange);
    return () => motion.removeEventListener("change", onChange);
  }, []);

  function togglePlayback() {
    const player = video.current;
    if (!player) return;
    if (player.paused) void player.play().catch(() => {});
    else player.pause();
  }

  return (
    <figure className="border-fd-border relative overflow-hidden rounded-2xl border">
      <video
        ref={video}
        aria-label="OpenBangla Keyboard typing demo"
        className="aspect-video w-full"
        width={1920}
        height={1080}
        muted
        loop
        playsInline
        preload="none"
        poster={`${demo}.webp`}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      >
        <source src={`${demo}-av1-1080p60.webm`} type='video/webm; codecs="av01.0.09M.08"' />
        <source src={`${demo}-vp9-1080p60.webm`} type='video/webm; codecs="vp9"' />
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
