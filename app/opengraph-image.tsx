import { ImageResponse } from "next/og";
import { anonClient } from "@/lib/supabase/public";
import { ogLogos } from "@/lib/og-logos";
import { monogram, teamsOf } from "@/lib/teams";
import type { Season } from "@/lib/types";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// Omjer se mijenja nakon svake utakmice — osvježi karticu svakih 10 min.
export const revalidate = 600;
export const alt = "Mrtvara Liga — omjer aktualne sezone";

export default async function Image() {
  const supabase = anonClient();
  const today = new Date().toISOString().slice(0, 10);
  const { data: seasons } = await supabase
    .from("seasons")
    .select("*")
    .order("starts_on", { ascending: false });
  const list = (seasons ?? []) as Season[];
  const season =
    list.find((s) => s.starts_on <= today) ?? list[list.length - 1] ?? null;
  const teams = teamsOf(season);

  let gq = supabase.from("goals").select("match_id, team, matches!inner(season_id)");
  if (season) gq = gq.eq("matches.season_id", season.id);
  const [{ data: goals }, logos] = await Promise.all([gq, ogLogos(teams)]);

  const perMatch = new Map<string, { s: number; b: number }>();
  for (const g of goals ?? []) {
    const e = perMatch.get(g.match_id) ?? { s: 0, b: 0 };
    if (g.team === "SPID") e.s++;
    else e.b++;
    perMatch.set(g.match_id, e);
  }
  let spidWins = 0;
  let beloWins = 0;
  for (const { s, b } of perMatch.values()) {
    if (s > b) spidWins++;
    else if (b > s) beloWins++;
  }

  const chip = (color: string, mono: string, logo?: string) =>
    logo ? (
      <img src={logo} alt={mono} width={210} style={{ borderRadius: 10 }} />
    ) : (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 130,
          height: 130,
          borderRadius: 26,
          background: color,
          color: "#fff",
          fontSize: 60,
          fontWeight: 800,
        }}
      >
        {mono}
      </div>
    );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0c10",
          color: "#f2f4f8",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            gap: 14,
            fontSize: 30,
            fontWeight: 700,
            letterSpacing: 8,
            color: "#9aa3b2",
            marginBottom: 40,
          }}
        >
          MRTVARA <span style={{ color: "#4c8dff" }}>LIGA</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 50 }}>
          {chip(teams.SPID.color, monogram(teams.SPID.name), logos.SPID)}
          <div style={{ display: "flex", fontSize: 130, fontWeight: 800 }}>
            <span style={{ color: teams.SPID.color }}>{spidWins}</span>
            <span style={{ color: "#6b7385", margin: "0 22px" }}>:</span>
            <span style={{ color: teams.BELO.color }}>{beloWins}</span>
          </div>
          {chip(teams.BELO.color, monogram(teams.BELO.name), logos.BELO)}
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "#9aa3b2", marginTop: 40, letterSpacing: 4 }}>
          {(season?.name ?? "Omjer pobjeda").toUpperCase()}
        </div>
      </div>
    ),
    size,
  );
}
