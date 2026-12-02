import Link from "next/link";
import { Trophy, ChevronRight } from "lucide-react";
import { getMatches } from "@/lib/queries";
import { isAdmin } from "@/lib/auth";
import { getSeasons, getCurrentSeason } from "@/lib/season";
import { teamsOf } from "@/lib/teams";
import { createSeason, updateSeason } from "@/lib/actions";
import SeasonTheme from "@/components/SeasonTheme";
import SeasonForm from "@/components/SeasonForm";
import DeleteSeasonButton from "@/components/DeleteSeasonButton";
import Crest from "@/components/Crest";
import { TeamName } from "@/components/SeasonTheme";
import type { Season } from "@/lib/types";

export const dynamic = "force-dynamic";

interface Tally {
  played: number;
  spidPts: number;
  beloPts: number;
  spidWins: number;
  beloWins: number;
  draws: number;
}

function nextJanuary(): string {
  return `${new Date().getFullYear() + 1}-01-01`;
}

export default async function SeasonsPage() {
  const [seasons, current, matches, admin] = await Promise.all([
    getSeasons(),
    getCurrentSeason(),
    getMatches(null),
    isAdmin(),
  ]);

  const tally = new Map<string, Tally>();
  for (const m of matches) {
    const t = tally.get(m.season_id) ?? {
      played: 0,
      spidPts: 0,
      beloPts: 0,
      spidWins: 0,
      beloWins: 0,
      draws: 0,
    };
    t.played++;
    if (m.spid_score > m.belo_score) {
      t.spidWins++;
      t.spidPts += 3;
    } else if (m.belo_score > m.spid_score) {
      t.beloWins++;
      t.beloPts += 3;
    } else {
      t.draws++;
      t.spidPts++;
      t.beloPts++;
    }
    tally.set(m.season_id, t);
  }

  const nextYear = new Date().getFullYear() + 1;

  return (
    <div className="space-y-4">
      <h1 className="display text-[28px] leading-tight">Sezone</h1>

      {seasons.length === 0 && (
        <p className="empty">Još nema nijedne sezone.</p>
      )}

      <div className="space-y-2.5">
        {seasons.map((s) => (
          <SeasonCard
            key={s.id}
            season={s}
            tally={tally.get(s.id)}
            isCurrent={s.id === current?.id}
            isUpcoming={!!current && s.starts_on > current.starts_on}
            admin={admin}
          />
        ))}
      </div>

      {admin && (
        <section className="space-y-2">
          <h2 className="eyebrow px-1 text-[11px] text-muted-2">Nova sezona</h2>
          <p className="px-1 text-[13px] text-muted">
            Utakmice se same svrstavaju u sezonu prema datumu. Nova sezona
            postaje aktualna na dan početka, a do tada je pod „Uskoro”.
          </p>
          <SeasonForm
            action={createSeason}
            copyOptions={seasons.map((s) => ({ id: s.id, name: s.name }))}
            defaults={{ name: `Sezona ${nextYear}`, starts_on: nextJanuary() }}
          />
        </section>
      )}
    </div>
  );
}

function SeasonCard({
  season,
  tally,
  isCurrent,
  isUpcoming,
  admin,
}: {
  season: Season;
  tally: Tally | undefined;
  isCurrent: boolean;
  isUpcoming: boolean;
  admin: boolean;
}) {
  const t = tally;
  const leader =
    t && t.spidPts !== t.beloPts
      ? t.spidPts > t.beloPts
        ? ("SPID" as const)
        : ("BELO" as const)
      : null;
  const finished = !isCurrent && !isUpcoming;

  return (
    <SeasonTheme teams={teamsOf(season)}>
      <section className="card overflow-hidden">
        <Link
          href={`/?sezona=${season.id}`}
          className="press flex items-center gap-3 px-4 py-3.5"
        >
          <div className="flex -space-x-2">
            <Crest team="SPID" size={30} />
            <Crest team="BELO" size={30} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="display truncate text-[17px]">{season.name}</span>
              {isCurrent && (
                <span className="eyebrow rounded-full bg-accent-soft px-2 py-0.5 text-[9px] text-accent">
                  Aktualna
                </span>
              )}
              {isUpcoming && (
                <span className="eyebrow rounded-full border border-border px-2 py-0.5 text-[9px] text-muted">
                  Uskoro
                </span>
              )}
            </div>
            <div className="truncate text-[13px] text-muted">
              <span className="text-spid">{season.spid_name}</span>
              <span className="text-muted-2"> vs </span>
              <span style={{ color: "var(--belo)" }}>{season.belo_name}</span>
            </div>
          </div>
          <div className="text-right">
            <div className="display text-[17px] tabular-nums">
              {t ? `${t.spidPts}:${t.beloPts}` : "—"}
            </div>
            <div className="text-[11px] text-muted-2">
              {t ? `${t.played} utakm.` : "bodovi"}
            </div>
          </div>
          <ChevronRight size={16} className="shrink-0 text-muted-2" />
        </Link>

        {leader && (
          <div className="flex items-center gap-2 border-t border-border px-4 py-2 text-[13px]">
            <Trophy size={14} className="text-accent" />
            <span className="text-muted">
              {finished ? "Prvak:" : "Vodi:"}
            </span>
            <span
              className="font-semibold"
              style={{ color: leader === "SPID" ? "var(--spid)" : "var(--belo)" }}
            >
              <TeamName team={leader} />
            </span>
            <span className="ml-auto tabular-nums text-muted-2">
              {t!.spidWins}-{t!.draws}-{t!.beloWins}
            </span>
          </div>
        )}

        {admin && (
          <details className="border-t border-border">
            <summary className="cursor-pointer px-4 py-2.5 text-[13px] text-muted hover:text-foreground">
              Uredi sezonu
            </summary>
            <div className="space-y-2 px-3 pb-3">
              <SeasonForm action={updateSeason.bind(null, season.id)} season={season} />
              {!t && <DeleteSeasonButton id={season.id} name={season.name} />}
            </div>
          </details>
        )}
      </section>
    </SeasonTheme>
  );
}
