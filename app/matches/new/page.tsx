import { redirect } from "next/navigation";
import { getPlayers } from "@/lib/queries";
import { isAdmin } from "@/lib/auth";
import { getSeasons } from "@/lib/season";
import NewMatchForm from "@/components/NewMatchForm";

export const dynamic = "force-dynamic";

export default async function NewMatchPage() {
  if (!(await isAdmin())) redirect("/login");
  const seasons = await getSeasons();
  // Sastavi po sezoni: forma sama bira sezonu prema datumu utakmice.
  const rosters = await Promise.all(
    seasons.map(async (s) => ({
      season: s,
      players: await getPlayers(s.id),
    })),
  );
  const players = rosters[0]?.players ?? (await getPlayers(null));

  return (
    <div className="space-y-4">
      <h1 className="display text-[28px] leading-tight">Nova utakmica</h1>
      {players.length === 0 ? (
        <p className="text-sm text-muted">
          Prvo dodaj igrače na stranici „Igrači”.
        </p>
      ) : seasons.length === 0 ? (
        <p className="text-sm text-muted">
          Prvo napravi sezonu na stranici „Sezone”.
        </p>
      ) : (
        <NewMatchForm
          rosters={rosters.map((r) => ({
            season: r.season,
            players: r.players,
          }))}
        />
      )}
    </div>
  );
}
