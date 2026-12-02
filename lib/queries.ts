import { createClient } from "@/lib/supabase/server";
import type {
  Player,
  PlayerStats,
  PlayerTeam,
  GoalWithNames,
  MatchSummary,
  Match,
  Season,
  Team,
} from "@/lib/types";
import type { Result } from "@/lib/stats";
import { getSeasons } from "@/lib/season";

/** Svi igrači; `team` je njihova ekipa u zadanoj sezoni (inače UNASSIGNED). */
export async function getPlayers(seasonId: string | null): Promise<Player[]> {
  const supabase = await createClient();
  const [{ data: players }, { data: assigned }] = await Promise.all([
    supabase
      .from("players")
      .select("id, name, created_at")
      .order("name", { ascending: true }),
    seasonId
      ? supabase
          .from("season_players")
          .select("player_id, team")
          .eq("season_id", seasonId)
      : Promise.resolve({ data: [] as { player_id: string; team: Team }[] }),
  ]);

  const teamOf = new Map(
    (assigned ?? []).map((a) => [a.player_id as string, a.team as Team]),
  );
  return (players ?? []).map((p) => ({
    ...(p as Omit<Player, "team">),
    team: teamOf.get(p.id as string) ?? "UNASSIGNED",
  }));
}

/** Utakmice sezone (ili sve ako je seasonId null), najnovije prve. */
export async function getMatches(
  seasonId: string | null = null,
): Promise<MatchSummary[]> {
  const supabase = await createClient();
  let q = supabase
    .from("matches")
    .select("*")
    .order("match_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (seasonId) q = q.eq("season_id", seasonId);
  const { data: matches } = await q;

  if (!matches || matches.length === 0) return [];

  // Za jednu sezonu filtriraj golove po njenim utakmicama; za sve sezone
  // dohvati sve (lista id-eva bi narasla preko granice URL-a).
  let gq = supabase.from("goals").select("match_id, team");
  if (seasonId)
    gq = gq.in(
      "match_id",
      matches.map((m) => m.id),
    );
  const { data: goals } = await gq;

  const scores = new Map<string, { spid: number; belo: number }>();
  for (const g of goals ?? []) {
    const s = scores.get(g.match_id) ?? { spid: 0, belo: 0 };
    if (g.team === "SPID") s.spid++;
    else s.belo++;
    scores.set(g.match_id, s);
  }

  return (matches as Match[]).map((m) => ({
    ...m,
    spid_score: scores.get(m.id)?.spid ?? 0,
    belo_score: scores.get(m.id)?.belo ?? 0,
  }));
}

export interface MatchDetail {
  match: Match;
  season: Season | null;
  spidLineup: Player[];
  beloLineup: Player[];
  goals: GoalWithNames[];
  spidScore: number;
  beloScore: number;
}

export async function getMatch(id: string): Promise<MatchDetail | null> {
  const supabase = await createClient();

  const { data: match } = await supabase
    .from("matches")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!match) return null;

  const { data: lineups } = await supabase
    .from("match_lineups")
    .select("team, slot, player:player_id(id, name, team, created_at)")
    .eq("match_id", id);

  // Sortiraj po slotu (vratar=0 prvi); starije utakmice (slot null) po imenu.
  const spidRows: { slot: number | null; player: Player }[] = [];
  const beloRows: { slot: number | null; player: Player }[] = [];
  for (const row of lineups ?? []) {
    const player = row.player as unknown as Player;
    if (!player) continue;
    const entry = { slot: (row.slot as number | null) ?? null, player };
    if (row.team === "SPID") spidRows.push(entry);
    else beloRows.push(entry);
  }
  const bySlot = (
    a: { slot: number | null; player: Player },
    b: { slot: number | null; player: Player },
  ) =>
    (a.slot ?? 99) - (b.slot ?? 99) ||
    a.player.name.localeCompare(b.player.name);
  const spidLineup: Player[] = spidRows.sort(bySlot).map((r) => r.player);
  const beloLineup: Player[] = beloRows.sort(bySlot).map((r) => r.player);

  const { data: goalRows } = await supabase
    .from("goals")
    .select(
      "*, scorer:scorer_id(name), assist:assist_id(name)",
    )
    .eq("match_id", id);

  const goals: GoalWithNames[] = (goalRows ?? []).map((g) => ({
    id: g.id,
    match_id: g.match_id,
    team: g.team as Team,
    scorer_id: g.scorer_id,
    assist_id: g.assist_id,
    minute: g.minute,
    created_at: g.created_at,
    scorer_name: (g.scorer as { name: string } | null)?.name ?? null,
    assist_name: (g.assist as { name: string } | null)?.name ?? null,
  }));

  goals.sort((a, b) => (a.minute ?? 999) - (b.minute ?? 999));

  const spidScore = goals.filter((g) => g.team === "SPID").length;
  const beloScore = goals.filter((g) => g.team === "BELO").length;

  const seasons = await getSeasons();
  const season = seasons.find((s) => s.id === match.season_id) ?? null;

  return {
    match: match as Match,
    season,
    spidLineup,
    beloLineup,
    goals,
    spidScore,
    beloScore,
  };
}

/** Statistika jedne sezone, sirovi redovi iz view-a. */
async function seasonStatRows(seasonId: string | null): Promise<PlayerStats[]> {
  const supabase = await createClient();
  let q = supabase.from("player_season_stats").select("*");
  if (seasonId) q = q.eq("season_id", seasonId);
  const { data } = await q;
  return (data ?? []) as PlayerStats[];
}

/**
 * Statistika igrača za sezonu. Za `seasonId = null` zbraja sve sezone, a
 * ekipa (dres uz ime) uzima se iz `teamSeasonId` (aktualna sezona).
 */
export async function getPlayerStats(
  seasonId: string | null,
  teamSeasonId: string | null = seasonId,
): Promise<PlayerStats[]> {
  const rows = await seasonStatRows(seasonId);
  if (seasonId) return rows;
  return sumStats(rows, teamSeasonId);
}

function sumStats(
  rows: PlayerStats[],
  teamSeasonId: string | null,
): PlayerStats[] {
  const byPlayer = new Map<string, PlayerStats>();
  for (const r of rows) {
    const cur = byPlayer.get(r.player_id);
    const team: PlayerTeam =
      r.season_id === teamSeasonId ? r.team : (cur?.team ?? "UNASSIGNED");
    if (!cur) {
      byPlayer.set(r.player_id, { ...r, season_id: undefined, team });
      continue;
    }
    cur.team = team;
    cur.appearances += r.appearances;
    cur.goals += r.goals;
    cur.assists += r.assists;
    cur.wins += r.wins;
    cur.losses += r.losses;
    cur.draws += r.draws;
  }
  return [...byPlayer.values()];
}

export interface SeasonLine extends PlayerStats {
  season: Season;
}

export interface GoalLogEntry {
  id: string;
  matchId: string;
  date: string;
  minute: number | null;
  team: Team;
  seasonId: string;
}

export interface PlayerProfile {
  player: Player;
  /** Sezona čija se ekipa prikazuje (zadnja u kojoj je igrač bio). */
  teamSeason: Season | null;
  stats: PlayerStats | null;
  seasonLines: SeasonLine[];
  goalLog: GoalLogEntry[];
  form: Result[]; // kronološki, zadnjih 5
  wins: number;
  losses: number;
  draws: number;
  maxGoalsInMatch: number;
  isTopScorer: boolean;
  isTopAssister: boolean;
}

export async function getPlayerProfile(
  id: string,
): Promise<PlayerProfile | null> {
  const supabase = await createClient();

  const { data: player } = await supabase
    .from("players")
    .select("id, name, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!player) return null;

  const [seasons, rows, matches, { data: lineups }, { data: goalRows }] =
    await Promise.all([
      getSeasons(),
      seasonStatRows(null),
      getMatches(null),
      supabase.from("match_lineups").select("match_id, team").eq("player_id", id),
      supabase
        .from("goals")
        .select("id, minute, team, match_id")
        .eq("scorer_id", id),
    ]);

  const seasonById = new Map(seasons.map((s) => [s.id, s]));
  const mine = rows.filter((r) => r.player_id === id);
  const seasonLines: SeasonLine[] = mine
    .filter((r) => r.season_id && seasonById.has(r.season_id))
    .map((r) => ({ ...r, season: seasonById.get(r.season_id!)! }))
    .sort((a, b) => b.season.starts_on.localeCompare(a.season.starts_on));

  // Ekipa: zadnja sezona u kojoj je igrač dodijeljen.
  const teamLine = seasonLines.find((l) => l.team !== "UNASSIGNED") ?? null;
  const teamSeason = teamLine?.season ?? null;

  const allStats = sumStats(rows, teamSeason?.id ?? null);
  const stats = allStats.find((s) => s.player_id === id) ?? null;

  const maxGoals = Math.max(0, ...allStats.map((s) => s.goals));
  const maxAssists = Math.max(0, ...allStats.map((s) => s.assists));
  const isTopScorer = !!stats && stats.goals > 0 && stats.goals === maxGoals;
  const isTopAssister =
    !!stats && stats.assists > 0 && stats.assists === maxAssists;

  // Golovi po meču (za hat-trick) + log
  const byMatch = new Map<string, number>();
  for (const g of goalRows ?? [])
    byMatch.set(g.match_id, (byMatch.get(g.match_id) ?? 0) + 1);
  const maxGoalsInMatch = Math.max(0, ...byMatch.values());

  const matchById = new Map(matches.map((m) => [m.id, m]));
  const goalLog: GoalLogEntry[] = (goalRows ?? [])
    .map((g) => ({
      id: g.id as string,
      matchId: g.match_id as string,
      date: matchById.get(g.match_id as string)?.match_date ?? "",
      minute: g.minute as number | null,
      team: g.team as Team,
      seasonId: matchById.get(g.match_id as string)?.season_id ?? "",
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  // Rezultati po odigranim mečevima (tim varira po meču)
  const summaryById = new Map(matches.map((m) => [m.id, m]));
  const played = (lineups ?? [])
    .map((l) => ({ team: l.team as Team, m: summaryById.get(l.match_id) }))
    .filter((x) => x.m)
    .sort((a, b) => a.m!.match_date.localeCompare(b.m!.match_date)); // staro→novo

  let wins = 0;
  let losses = 0;
  let draws = 0;
  const results: Result[] = [];
  for (const { team, m } of played) {
    const mine = team === "SPID" ? m!.spid_score : m!.belo_score;
    const theirs = team === "SPID" ? m!.belo_score : m!.spid_score;
    const r: Result = mine > theirs ? "W" : mine < theirs ? "L" : "D";
    results.push(r);
    if (r === "W") wins++;
    else if (r === "L") losses++;
    else draws++;
  }

  return {
    player: {
      ...(player as Omit<Player, "team">),
      team: teamLine?.team ?? "UNASSIGNED",
    },
    teamSeason,
    stats,
    seasonLines,
    goalLog,
    form: results.slice(-5),
    wins,
    losses,
    draws,
    maxGoalsInMatch,
    isTopScorer,
    isTopAssister,
  };
}
