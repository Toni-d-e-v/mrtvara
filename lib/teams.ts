import type { Season, SeasonTeams, Team } from "@/lib/types";

/** Rezerva dok baza nema nijednu sezonu (npr. prije migracije 0002). */
export const DEFAULT_TEAMS: SeasonTeams = {
  SPID: {
    name: "LIQUI MOLY",
    color: "#2f6bff",
    logo: "/logos/liqui-moly.png",
    badge: null,
  },
  BELO: {
    name: "FORMULA",
    color: "#e23744",
    logo: "/logos/formula.png",
    badge: "/logos/formula-mark.png",
  },
};

export const SIDES: Team[] = ["SPID", "BELO"];

export function teamsOf(season: Season | null | undefined): SeasonTeams {
  if (!season) return DEFAULT_TEAMS;
  return {
    SPID: {
      name: season.spid_name,
      color: season.spid_color,
      logo: season.spid_logo,
      badge: season.spid_badge,
    },
    BELO: {
      name: season.belo_name,
      color: season.belo_color,
      logo: season.belo_logo,
      badge: season.belo_badge,
    },
  };
}

/** Inicijali za grb bez loga: „LIQUI MOLY” → „LM”, „Formula” → „F”. */
export function monogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** Svjetlija varijanta boje za konfete i sl. (#rrggbb → #rrggbb). */
export function tint(hex: string, amount = 0.45): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

/** CSS varijable boja ekipa — za elemente gdje omotač nije dopušten (npr. <tr>). */
export function themeVars(teams: SeasonTeams): Record<string, string> {
  return {
    "--spid": teams.SPID.color,
    "--spid-shade": `color-mix(in srgb, ${teams.SPID.color} 68%, black)`,
    "--belo": teams.BELO.color,
    "--belo-shade": `color-mix(in srgb, ${teams.BELO.color} 68%, black)`,
  };
}
