import Link from "next/link";
import { Plus } from "lucide-react";
import { getMatches } from "@/lib/queries";
import { isAdmin } from "@/lib/auth";
import { resolveSeason, ALL_SEASONS } from "@/lib/season";
import { teamsOf } from "@/lib/teams";
import MatchCard from "@/components/MatchCard";
import RivalryHeader from "@/components/RivalryHeader";
import RealtimeRefresher from "@/components/RealtimeRefresher";
import SeasonPicker from "@/components/SeasonPicker";
import SeasonTheme from "@/components/SeasonTheme";
import { teamForm } from "@/lib/stats";
import type { Season } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ sezona?: string | string[] }>;
}) {
  const sel = await resolveSeason((await searchParams).sezona);
  const [matches, admin] = await Promise.all([
    getMatches(sel.all ? null : (sel.selected?.id ?? null)),
    isAdmin(),
  ]);

  let spidWins = 0;
  let beloWins = 0;
  let draws = 0;
  let spidGoals = 0;
  let beloGoals = 0;
  for (const m of matches) {
    spidGoals += m.spid_score;
    beloGoals += m.belo_score;
    if (m.spid_score > m.belo_score) spidWins++;
    else if (m.belo_score > m.spid_score) beloWins++;
    else draws++;
  }

  // U „Sve sezone” prikazu svaka utakmica nosi boje i imena svoje sezone.
  const seasonById = new Map<string, Season>(sel.seasons.map((s) => [s.id, s]));
  const upcoming = sel.seasons.find(
    (s) => sel.current && s.starts_on > sel.current.starts_on,
  );

  return (
    <div className="space-y-4">
      <RealtimeRefresher />

      {sel.seasons.length > 0 && (
        <div className="flex items-center justify-between gap-2">
          <h1 className="display text-[22px] leading-tight">
            {sel.all ? "Sve sezone" : (sel.selected?.name ?? "Utakmice")}
          </h1>
          <SeasonPicker
            seasons={sel.seasons}
            value={sel.all ? ALL_SEASONS : (sel.selected?.id ?? "")}
            currentId={sel.current?.id ?? null}
          />
        </div>
      )}

      {upcoming && !sel.all && sel.selected?.id === sel.current?.id && (
        <Link
          href={`/players?sezona=${upcoming.id}`}
          className="card press block px-4 py-3 text-[13px] text-muted"
        >
          <span className="eyebrow mr-1.5 text-[10px] text-accent">Uskoro</span>
          {upcoming.name} kreće{" "}
          {new Date(upcoming.starts_on + "T00:00:00").toLocaleDateString(
            "hr-HR",
            { day: "numeric", month: "long", year: "numeric" },
          )}
          : {upcoming.spid_name} vs {upcoming.belo_name}
        </Link>
      )}

      {/* Ekipe se mijenjaju po sezonama, pa omjer ima smisla samo unutar jedne. */}
      {!sel.all && (
      <SeasonTheme teams={teamsOf(sel.selected)}>
        <RivalryHeader
          total={matches.length}
          spidWins={spidWins}
          beloWins={beloWins}
          draws={draws}
          spidGoals={spidGoals}
          beloGoals={beloGoals}
          spidForm={teamForm(matches, "SPID")}
          beloForm={teamForm(matches, "BELO")}
        />
      </SeasonTheme>
      )}

      {admin && (
        <Link
          href="/matches/new"
          className="btn transition-opacity active:opacity-80"
        >
          <Plus size={18} strokeWidth={2.5} />
          Nova utakmica
        </Link>
      )}

      <section className="space-y-2.5">
        <h2 className="eyebrow px-1 text-[11px] text-muted-2">Povijest</h2>
        {matches.length === 0 ? (
          <p className="empty">
            Još nema odigranih utakmica u ovoj sezoni.
            {admin && " Klikni „Nova utakmica” da dodaš prvu."}
          </p>
        ) : (
          matches.map((m, i) => (
            <div
              key={m.id}
              className="rise-in"
              style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
            >
              <SeasonTheme teams={teamsOf(seasonById.get(m.season_id))}>
                <MatchCard match={m} />
              </SeasonTheme>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
