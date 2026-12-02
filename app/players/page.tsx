import Link from "next/link";
import { getPlayers } from "@/lib/queries";
import { isAdmin } from "@/lib/auth";
import { resolveSeason } from "@/lib/season";
import { teamsOf } from "@/lib/teams";
import SeasonPicker from "@/components/SeasonPicker";
import SeasonTheme from "@/components/SeasonTheme";
import AddPlayerForm from "@/components/AddPlayerForm";
import PlayerRow from "@/components/PlayerRow";
import KitChip from "@/components/KitChip";
import type { Player } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PlayersPage({
  searchParams,
}: {
  searchParams: Promise<{ sezona?: string | string[] }>;
}) {
  const sel = await resolveSeason((await searchParams).sezona);
  const season = sel.selected;
  const [players, admin] = await Promise.all([
    getPlayers(season?.id ?? null),
    isAdmin(),
  ]);
  const teams = teamsOf(season);

  const groups: {
    title: string;
    team: Player["team"];
    color?: string;
  }[] = [
    { title: teams.SPID.name, team: "SPID", color: "var(--spid)" },
    { title: teams.BELO.name, team: "BELO", color: "var(--belo)" },
    {
      title: admin ? "Nisu u ovoj sezoni" : "Neopredijeljeni",
      team: "UNASSIGNED",
    },
  ];

  return (
    <SeasonTheme teams={teams}>
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="display text-[28px] leading-tight">Igrači</h1>
        {sel.seasons.length > 1 && season && (
          <SeasonPicker
            seasons={sel.seasons}
            value={season.id}
            currentId={sel.current?.id ?? null}
            allowAll={false}
          />
        )}
      </div>

      {admin && season && (
        <p className="px-1 text-[13px] text-muted">
          Sastavi za <span className="text-foreground">{season.name}</span>.
          Ekipa vrijedi samo za tu sezonu, a stara statistika ostaje.
        </p>
      )}

      {admin && !season && (
        <Link href="/seasons" className="card press block px-4 py-3 text-sm text-muted">
          Još nema sezone. Napravi prvu na stranici <span className="text-accent">Sezone</span>.
        </Link>
      )}

      {admin && <AddPlayerForm seasonId={season?.id ?? null} />}

      {groups.map((g) => {
        const list = players.filter((p) => p.team === g.team);
        if (list.length === 0) return null;
        return (
          <section key={g.team} className="space-y-2">
            <div className="flex items-center gap-2 px-1">
              {(g.team === "SPID" || g.team === "BELO") && (
                <KitChip team={g.team} size={15} />
              )}
              <h2 className="eyebrow text-[11px]" style={{ color: g.color }}>
                {g.title}
              </h2>
              <span className="text-[12px] tabular-nums text-muted-2">
                {list.length}
              </span>
            </div>

            {admin ? (
              <div className="space-y-2">
                {list.map((p) => (
                  <PlayerRow
                    key={p.id}
                    player={p}
                    admin
                    seasonId={season?.id ?? null}
                  />
                ))}
              </div>
            ) : (
              <div className="card list overflow-hidden">
                {list.map((p) => (
                  <PlayerRow
                    key={p.id}
                    player={p}
                    admin={false}
                    seasonId={season?.id ?? null}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
    </SeasonTheme>
  );
}
