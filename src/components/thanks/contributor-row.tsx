"use client";

import { ContributorAvatar } from "@/components/thanks/contributor-avatar";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fd-foreground";

export function ContributorRow({
  name,
  rank,
  commits,
  login,
  avatar,
}: {
  name: string;
  rank: number;
  commits: number;
  login?: string;
  avatar?: string;
}) {
  const profileUrl = login ? `https://github.com/${login}` : null;

  return (
    <tr className="border-fd-border hover:bg-fd-accent/40 border-t transition-colors">
      <td className="text-fd-muted-foreground px-3 py-2.5 text-right tabular-nums sm:px-4">
        {rank}
      </td>
      <td className="px-3 py-2.5 sm:px-4">
        <span className="flex min-w-0 items-center gap-2.5">
          <ContributorAvatar name={name} avatar={avatar} />
          {profileUrl ? (
            <a
              href={profileUrl}
              target="_blank"
              rel="noreferrer"
              className={`text-fd-card-foreground hover:text-brand-text transition-colors ${focusRing}`}
            >
              {name}
            </a>
          ) : (
            <span className="text-fd-card-foreground">{name}</span>
          )}
          {name.endsWith("[bot]") && (
            <span className="border-fd-border text-fd-muted-foreground rounded border px-1.5 py-0.5 text-[10px] tracking-wide uppercase">
              bot
            </span>
          )}
        </span>
      </td>
      <td className="text-fd-foreground px-3 py-2.5 text-right font-medium tabular-nums sm:px-4">
        {commits}
      </td>
    </tr>
  );
}
