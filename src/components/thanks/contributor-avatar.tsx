"use client";

import Image from "next/image";
import { useState } from "react";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export function ContributorAvatar({ name, avatar }: { name: string; avatar?: string }) {
  const [failedAvatar, setFailedAvatar] = useState<string>();

  return (
    <span
      aria-hidden
      className="border-fd-border bg-fd-muted text-fd-muted-foreground flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full border text-[10px] font-medium tracking-wide uppercase"
    >
      {avatar && avatar !== failedAvatar ? (
        <Image
          src={avatar}
          alt=""
          width={24}
          height={24}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedAvatar(avatar)}
          ref={(image) => {
            // An image that failed before hydration never fires onError.
            if (image?.complete && image.naturalWidth === 0) setFailedAvatar(avatar);
          }}
          className="size-full object-cover"
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}
