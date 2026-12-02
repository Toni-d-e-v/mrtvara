"use client";

import type { Team } from "@/lib/types";
import { monogram } from "@/lib/teams";
import { useTeam } from "@/components/SeasonTheme";

/**
 * Logo ekipe u aktivnoj sezoni. `width` je u px; visina prati omjer slike.
 * Bez loga crta monogram u boji ekipe.
 */
export default function TeamLogo({
  team,
  width = 72,
  className = "",
  priority = false,
}: {
  team: Team;
  width?: number;
  className?: string;
  priority?: boolean;
}) {
  const t = useTeam(team);

  if (!t.logo) {
    return (
      <span
        className={`display grid place-items-center rounded-[6px] text-white ring-1 ring-white/10 ${className}`}
        style={{
          width,
          height: Math.round(width * 0.62),
          background: `linear-gradient(180deg, var(--${team.toLowerCase()}), var(--${team.toLowerCase()}-shade))`,
          fontSize: Math.round(width * 0.3),
        }}
        aria-label={t.name}
        role="img"
      >
        {monogram(t.name)}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- loga dolaze i iz Storagea
    <img
      src={t.logo}
      alt={t.name}
      width={width}
      loading={priority ? "eager" : "lazy"}
      className={`h-auto rounded-[3px] object-contain ring-1 ring-white/10 ${className}`}
      style={{ width, maxHeight: width * 0.75 }}
    />
  );
}
