"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Crown } from "lucide-react";
import type { Player, Season, Team } from "@/lib/types";
import { createMatch } from "@/lib/actions";
import { teamsOf } from "@/lib/teams";
import KitChip from "@/components/KitChip";
import SeasonTheme from "@/components/SeasonTheme";

type Assignment = Record<string, Team | "OUT">;

function nextFriday(): string {
  const d = new Date();
  const day = d.getDay(); // 0 Sun .. 5 Fri
  const diff = (5 - day + 7) % 7;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

function initialAssignment(players: Player[]): Assignment {
  const init: Assignment = {};
  for (const p of players)
    init[p.id] = p.team === "SPID" || p.team === "BELO" ? p.team : "OUT";
  return init;
}

/** `rosters` je poredan od najnovije sezone; utakmica ide u sezonu po datumu. */
function rosterFor(
  rosters: { season: Season; players: Player[] }[],
  date: string,
) {
  return (
    rosters.find((r) => r.season.starts_on <= date) ??
    rosters[rosters.length - 1]
  );
}

export default function NewMatchForm({
  rosters,
}: {
  rosters: { season: Season; players: Player[] }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(nextFriday());
  const [spidGk, setSpidGk] = useState<string | null>(null);
  const [beloGk, setBeloGk] = useState<string | null>(null);

  const { season, players } = rosterFor(rosters, date);
  const [assign, setAssign] = useState<Assignment>(() =>
    initialAssignment(players),
  );
  const [assignSeason, setAssignSeason] = useState(season.id);

  // Datum prešao u drugu sezonu → postave iz sastava te sezone.
  if (assignSeason !== season.id) {
    setAssignSeason(season.id);
    setAssign(initialAssignment(players));
    setSpidGk(null);
    setBeloGk(null);
  }

  const counts = useMemo(() => {
    let spid = 0;
    let belo = 0;
    for (const v of Object.values(assign)) {
      if (v === "SPID") spid++;
      else if (v === "BELO") belo++;
    }
    return { spid, belo };
  }, [assign]);

  function set(id: string, team: Team | "OUT") {
    setAssign((a) => ({ ...a, [id]: team }));
    if (team !== "SPID" && spidGk === id) setSpidGk(null);
    if (team !== "BELO" && beloGk === id) setBeloGk(null);
  }

  function toggleGk(id: string, team: Team) {
    if (team === "SPID") setSpidGk((g) => (g === id ? null : id));
    else setBeloGk((g) => (g === id ? null : id));
  }

  function submit() {
    setError(null);
    const spidIds = players.filter((p) => assign[p.id] === "SPID").map((p) => p.id);
    const beloIds = players.filter((p) => assign[p.id] === "BELO").map((p) => p.id);
    if (spidIds.length === 0 || beloIds.length === 0) {
      setError("Obje ekipe moraju imati barem jednog igrača.");
      return;
    }
    startTransition(async () => {
      const res = await createMatch({
        matchDate: date,
        spidIds,
        beloIds,
        spidGkId: spidGk,
        beloGkId: beloGk,
      });
      if (res.error) setError(res.error);
      else if (res.id) router.push(`/matches/${res.id}`);
    });
  }

  return (
    <SeasonTheme teams={teamsOf(season)}>
    <div className="space-y-4">
      <div>
        <label className="eyebrow mb-1.5 block text-[11px] text-muted">
          Datum
        </label>
        <input
          type="date"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className="field font-mono"
        />
        <p className="mt-1.5 px-1 text-[12px] text-muted-2">
          Ide u <span className="text-foreground">{season.name}</span> ·{" "}
          {season.spid_name} vs {season.belo_name}
        </p>
      </div>

      <div className="flex items-center justify-between rounded-md border border-border bg-surface px-3 py-2">
        <span className="flex items-center gap-1.5 eyebrow text-sm text-spid">
          <KitChip team="SPID" size={16} /> {counts.spid}
        </span>
        <span className="eyebrow text-[11px] text-muted-2">postava</span>
        <span className="flex items-center gap-1.5 eyebrow text-sm" style={{ color: "var(--belo)" }}>
          {counts.belo} <KitChip team="BELO" size={16} />
        </span>
      </div>

      <div className="space-y-1.5">
        {players.map((p) => {
          const v = assign[p.id];
          return (
            <div
              key={p.id}
              className="flex items-center gap-2 card px-3 py-2"
            >
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {p.name}
              </span>
              {(v === "SPID" || v === "BELO") && (
                <button
                  type="button"
                  onClick={() => toggleGk(p.id, v)}
                  aria-label="Vratar"
                  title="Vratar"
                  className="shrink-0 transition-colors"
                  style={{
                    color:
                      (v === "SPID" && spidGk === p.id) ||
                      (v === "BELO" && beloGk === p.id)
                        ? "var(--accent)"
                        : "var(--muted-2)",
                  }}
                >
                  <Crown size={16} />
                </button>
              )}
              <div className="segmented">
                <Seg active={v === "SPID"} color="var(--spid)" onClick={() => set(p.id, "SPID")}>
                  <KitChip team="SPID" size={16} />
                </Seg>
                <Seg active={v === "OUT"} color="var(--muted-2)" onClick={() => set(p.id, "OUT")}>
                  —
                </Seg>
                <Seg active={v === "BELO"} color="var(--belo)" onClick={() => set(p.id, "BELO")}>
                  <KitChip team="BELO" size={16} />
                </Seg>
              </div>
            </div>
          );
        })}
      </div>

      {error && <p className="text-sm text-loss">{error}</p>}

      <button
        onClick={submit}
        disabled={pending}
        className="btn transition-opacity active:opacity-80 disabled:opacity-60"
      >
        {pending ? "Spremam…" : "Kreiraj utakmicu"}
      </button>
    </div>
    </SeasonTheme>
  );
}

function Seg({
  active,
  color,
  onClick,
  children,
}: {
  active: boolean;
  color: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-active={active}
      className="flex min-w-[2.6rem] items-center justify-center"
      style={{
        background: active ? `color-mix(in srgb, ${color} 22%, transparent)` : "transparent",
        color: active ? "var(--foreground)" : "var(--muted)",
        boxShadow: active ? `inset 0 0 0 1.5px ${color}` : "none",
      }}
    >
      {children}
    </button>
  );
}
