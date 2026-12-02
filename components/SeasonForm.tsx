"use client";

import { useActionState, useState } from "react";
import { Check, Plus } from "lucide-react";
import type { Season, Team } from "@/lib/types";
import { monogram } from "@/lib/teams";

type State = { error?: string; ok?: boolean } | undefined;

/**
 * Forma za novu sezonu ili uređivanje postojeće: ime, početak i dvije
 * ekipe (ime, boja, logo). `action` je createSeason ili updateSeason.bind(id).
 */
export default function SeasonForm({
  action,
  season,
  copyOptions = [],
  defaults,
}: {
  action: (prev: State, fd: FormData) => Promise<State>;
  season?: Season;
  copyOptions?: { id: string; name: string }[];
  defaults?: { name: string; starts_on: string };
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const editing = !!season;

  return (
    <form action={formAction} className="card space-y-3 p-4">
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <label className="space-y-1">
          <span className="eyebrow block text-[10px] text-muted-2">Ime sezone</span>
          <input
            name="name"
            required
            defaultValue={season?.name ?? defaults?.name}
            placeholder="Sezona 2027"
            className="field"
          />
        </label>
        <label className="space-y-1">
          <span className="eyebrow block text-[10px] text-muted-2">Početak</span>
          <input
            name="starts_on"
            type="date"
            required
            defaultValue={season?.starts_on ?? defaults?.starts_on}
            className="field font-mono"
          />
        </label>
      </div>

      <TeamFields side="SPID" season={season} fallbackColor="#2f6bff" />
      <TeamFields side="BELO" season={season} fallbackColor="#e23744" />

      {!editing && copyOptions.length > 0 && (
        <label className="block space-y-1">
          <span className="eyebrow block text-[10px] text-muted-2">
            Sastavi igrača
          </span>
          <select name="copy_from" defaultValue={copyOptions[0].id} className="field">
            {copyOptions.map((o) => (
              <option key={o.id} value={o.id}>
                Prenesi iz: {o.name}
              </option>
            ))}
            <option value="">Kreni bez sastava</option>
          </select>
        </label>
      )}

      {state?.error && <p className="text-[13px] text-loss">{state.error}</p>}
      {state?.ok && (
        <p className="flex items-center gap-1 text-[13px] text-win">
          <Check size={14} /> Spremljeno.
        </p>
      )}

      <button type="submit" disabled={pending} className="btn disabled:opacity-60">
        {editing ? <Check size={17} /> : <Plus size={17} strokeWidth={2.5} />}
        {pending ? "Spremam…" : editing ? "Spremi promjene" : "Napravi sezonu"}
      </button>
    </form>
  );
}

function TeamFields({
  side,
  season,
  fallbackColor,
}: {
  side: Team;
  season?: Season;
  fallbackColor: string;
}) {
  const key = side === "SPID" ? "spid" : "belo";
  const [name, setName] = useState(
    season ? (side === "SPID" ? season.spid_name : season.belo_name) : "",
  );
  const [color, setColor] = useState(
    season ? (side === "SPID" ? season.spid_color : season.belo_color) : fallbackColor,
  );
  const currentLogo = season
    ? side === "SPID"
      ? season.spid_logo
      : season.belo_logo
    : null;
  const [preview, setPreview] = useState<string | null>(currentLogo);

  return (
    <fieldset
      className="space-y-2 rounded-[14px] border p-3"
      style={{ borderColor: `color-mix(in srgb, ${color} 45%, transparent)` }}
    >
      <legend className="eyebrow px-1 text-[10px]" style={{ color }}>
        {side === "SPID" ? "Ekipa 1" : "Ekipa 2"}
      </legend>

      <div className="flex items-center gap-2">
        <span
          className="display grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-[10px] text-[13px] text-white"
          style={{ background: color }}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- lokalni pregled
            <img src={preview} alt="" className="h-full w-full object-contain" />
          ) : (
            monogram(name || "?")
          )}
        </span>
        <input
          name={`${key}_name`}
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ime ekipe"
          className="field min-w-0 flex-1"
        />
        <input
          name={`${key}_color`}
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          aria-label="Boja ekipe"
          className="h-10 w-10 shrink-0 cursor-pointer rounded-[10px] border border-border bg-transparent"
        />
      </div>

      <div className="flex items-center gap-3">
        <label className="chip press cursor-pointer">
          {preview ? "Promijeni logo" : "Dodaj logo"}
          <input
            name={`${key}_logo`}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              setPreview(f ? URL.createObjectURL(f) : currentLogo);
            }}
          />
        </label>
        {season && currentLogo && (
          <label className="flex items-center gap-1.5 text-[12px] text-muted">
            <input type="checkbox" name={`${key}_logo_remove`} />
            Ukloni logo
          </label>
        )}
        <span className="text-[11px] text-muted-2">PNG/JPG/WebP do 1 MB</span>
      </div>
    </fieldset>
  );
}
