"use client";

import { useId } from "react";
import type { Team } from "@/lib/types";
import { monogram } from "@/lib/teams";
import { useTeam } from "@/components/SeasonTheme";

/**
 * Klupski grb (SVG štit) u boji ekipe aktivne sezone, sa znakom (badge),
 * logom ili monogramom u sredini.
 * SPID strana ima chevron, BELO trkaće pruge — da se razlikuju i bez boje.
 */
export default function Crest({
  team,
  size = 48,
  className = "",
}: {
  team: Team;
  size?: number;
  className?: string;
}) {
  const t = useTeam(team);
  const isSpid = team === "SPID";
  const base = isSpid ? "var(--spid)" : "var(--belo)";
  const shade = isSpid ? "var(--spid-shade)" : "var(--belo-shade)";
  const gid = `crest-${team}-${useId().replace(/:/g, "")}`;
  const mark = t.badge ?? t.logo;
  // Kvadratni znak ide veći, široki wordmark uži da stane u štit.
  const box = t.badge ? { w: 56, h: 56 } : { w: 74, h: 48 };

  return (
    <svg
      width={size}
      height={size * 1.2}
      viewBox="0 0 100 120"
      className={className}
      aria-label={t.name}
      role="img"
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={base} />
          <stop offset="1" stopColor={shade} />
        </linearGradient>
        <clipPath id={`${gid}-clip`}>
          <path d="M50 4 L94 20 V62 C94 90 74 110 50 116 C26 110 6 90 6 62 V20 Z" />
        </clipPath>
      </defs>

      <path
        d="M50 4 L94 20 V62 C94 90 74 110 50 116 C26 110 6 90 6 62 V20 Z"
        fill={`url(#${gid})`}
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="2.5"
      />

      <g clipPath={`url(#${gid}-clip)`}>
        {isSpid ? (
          <path
            d="M6 44 L50 62 L94 44 V56 L50 74 L6 56 Z"
            fill="rgba(255,255,255,0.16)"
          />
        ) : (
          <>
            <rect
              x="-30"
              y="18"
              width="14"
              height="150"
              transform="rotate(28 50 60)"
              fill="rgba(255,255,255,0.16)"
            />
            <rect
              x="0"
              y="18"
              width="14"
              height="150"
              transform="rotate(28 50 60)"
              fill="rgba(255,255,255,0.12)"
            />
          </>
        )}
      </g>

      {mark ? (
        <image
          href={mark}
          x={(100 - box.w) / 2}
          y={56 - box.h / 2}
          width={box.w}
          height={box.h}
          preserveAspectRatio="xMidYMid meet"
        />
      ) : (
        <text
          x="50"
          y="66"
          textAnchor="middle"
          fontSize="30"
          fontWeight="800"
          fill="#fff"
          style={{ fontFamily: "var(--font-display), sans-serif" }}
        >
          {monogram(t.name)}
        </text>
      )}
    </svg>
  );
}
