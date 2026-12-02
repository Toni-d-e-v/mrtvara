export type Team = "SPID" | "BELO";
export type PlayerTeam = Team | "UNASSIGNED";

export interface Player {
  id: string;
  name: string;
  /** Ekipa u sezoni za koju je igrač učitan (season_players). */
  team: PlayerTeam;
  created_at: string;
}

export interface Season {
  id: string;
  name: string;
  starts_on: string;
  spid_name: string;
  spid_color: string;
  spid_logo: string | null;
  spid_badge: string | null;
  belo_name: string;
  belo_color: string;
  belo_logo: string | null;
  belo_badge: string | null;
  created_at: string;
}

/** Kako se jedna strana (SPID/BELO) zove i izgleda u nekoj sezoni. */
export interface TeamIdentity {
  name: string;
  color: string;
  logo: string | null;
  badge: string | null;
}

export type SeasonTeams = Record<Team, TeamIdentity>;

export interface Match {
  id: string;
  match_date: string;
  season_id: string;
  created_at: string;
}

export interface MatchLineup {
  match_id: string;
  player_id: string;
  team: Team;
  slot: number | null; // 0 = vratar, 1..n = redovi; null = starije utakmice
}

export interface Goal {
  id: string;
  match_id: string;
  team: Team;
  scorer_id: string | null;
  assist_id: string | null;
  minute: number | null;
  created_at: string;
}

export interface PlayerStats {
  season_id?: string;
  player_id: string;
  name: string;
  team: PlayerTeam;
  appearances: number;
  goals: number;
  assists: number;
  wins: number;
  losses: number;
  draws: number;
}

// A goal joined with player names, used in the match timeline.
export interface GoalWithNames extends Goal {
  scorer_name: string | null;
  assist_name: string | null;
}

// Aggregated match info for lists.
export interface MatchSummary extends Match {
  spid_score: number;
  belo_score: number;
}
