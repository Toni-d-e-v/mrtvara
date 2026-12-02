"use client";

import { createContext, useContext } from "react";
import type { SeasonTeams, Team, TeamIdentity } from "@/lib/types";
import { DEFAULT_TEAMS, themeVars } from "@/lib/teams";

const Ctx = createContext<SeasonTeams>(DEFAULT_TEAMS);

/**
 * Daje imenima, logima i bojama ekipa vrijednosti jedne sezone.
 * Boje idu kroz CSS varijable (--spid, --belo …) pa sve postojeće klase
 * (text-spid, var(--belo)) automatski prate sezonu. Može se gnijezditi:
 * utakmica iz stare sezone dobiva svoje boje unutar aktualne.
 */
export default function SeasonTheme({
  teams,
  children,
}: {
  teams: SeasonTeams;
  children: React.ReactNode;
}) {
  const style = { ...themeVars(teams), display: "contents" } as React.CSSProperties;

  return (
    <Ctx.Provider value={teams}>
      <div style={style}>{children}</div>
    </Ctx.Provider>
  );
}

export function useTeams(): SeasonTeams {
  return useContext(Ctx);
}

export function useTeam(team: Team): TeamIdentity {
  return useContext(Ctx)[team];
}

/** Ime ekipe u aktivnoj sezoni — za server komponente koje nemaju hook. */
export function TeamName({ team }: { team: Team }) {
  return <>{useTeam(team).name}</>;
}
