"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSeasons, seasonForDate } from "@/lib/season";
import type { Team } from "@/lib/types";

const HEX = /^#[0-9a-f]{6}$/i;

// ---------- Auth ----------

export async function signIn(
  _prev: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) return { error: "Pogrešan email ili lozinka." };

  revalidatePath("/", "layout");
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

// ---------- Players ----------

export async function addPlayer(
  formData: FormData,
): Promise<{ error?: string }> {
  const name = String(formData.get("name") ?? "").trim();
  const team = String(formData.get("team") ?? "UNASSIGNED");
  const seasonId = String(formData.get("seasonId") ?? "");
  if (!name) return { error: "Upiši ime igrača." };

  const supabase = await createClient();
  const { data: player, error } = await supabase
    .from("players")
    .insert({ name })
    .select("id")
    .single();

  if (error || !player) {
    // 23505 = unique violation, 42501 = RLS ne dopušta upis
    if (error?.code === "23505") return { error: `„${name}” već postoji.` };
    if (error?.code === "42501")
      return { error: "Nemaš admin prava — prijavi se ponovno." };
    return { error: error?.message ?? "Greška pri dodavanju igrača." };
  }

  if (seasonId && (team === "SPID" || team === "BELO")) {
    await supabase
      .from("season_players")
      .insert({ season_id: seasonId, player_id: player.id, team });
  }

  revalidatePath("/players");
  revalidatePath("/stats");
  return {};
}

/** Ekipa igrača u sezoni; UNASSIGNED ga miče iz sezone. */
export async function updatePlayerTeam(
  seasonId: string,
  playerId: string,
  team: Team | "UNASSIGNED",
): Promise<void> {
  const supabase = await createClient();
  if (team === "UNASSIGNED") {
    await supabase
      .from("season_players")
      .delete()
      .eq("season_id", seasonId)
      .eq("player_id", playerId);
  } else {
    await supabase
      .from("season_players")
      .upsert({ season_id: seasonId, player_id: playerId, team });
  }
  revalidatePath("/players");
  revalidatePath("/stats");
}

export async function updatePlayerName(
  id: string,
  name: string,
): Promise<{ error?: string }> {
  const trimmed = name.trim();
  if (!trimmed) return { error: "Ime ne može biti prazno." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("players")
    .update({ name: trimmed })
    .eq("id", id);
  if (error) return { error: "Ime već postoji ili je neispravno." };
  revalidatePath("/players");
  revalidatePath("/stats");
  return {};
}

export async function deletePlayer(id: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from("players").delete().eq("id", id);
  revalidatePath("/players");
  revalidatePath("/stats");
}

// ---------- Matches ----------

export async function createMatch(input: {
  matchDate: string;
  spidIds: string[];
  beloIds: string[];
  spidGkId?: string | null;
  beloGkId?: string | null;
}): Promise<{ error?: string; id?: string }> {
  const supabase = await createClient();

  const season = seasonForDate(await getSeasons(), input.matchDate);
  if (!season) return { error: "Nema nijedne sezone — prvo napravi sezonu." };

  const { data: match, error } = await supabase
    .from("matches")
    .insert({ match_date: input.matchDate, season_id: season.id })
    .select("id")
    .single();

  if (error || !match) return { error: "Greška pri kreiranju utakmice." };

  // Vratar dobiva slot 0, ostali 1..n (redom). 4+1 raspored na terenu.
  const build = (ids: string[], team: "SPID" | "BELO", gk?: string | null) => {
    const ordered = [
      ...ids.filter((id) => id === gk),
      ...ids.filter((id) => id !== gk),
    ];
    return ordered.map((player_id, i) => ({
      match_id: match.id,
      player_id,
      team,
      slot: i,
    }));
  };

  const lineups = [
    ...build(input.spidIds, "SPID", input.spidGkId),
    ...build(input.beloIds, "BELO", input.beloGkId),
  ];

  if (lineups.length > 0) {
    const { error: lineupError } = await supabase
      .from("match_lineups")
      .insert(lineups);
    if (lineupError) return { error: "Greška pri spremanju postava." };
  }

  revalidatePath("/");
  return { id: match.id };
}

export async function deleteMatch(id: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from("matches").delete().eq("id", id);
  revalidatePath("/");
  revalidatePath("/stats");
}

// ---------- Goals ----------

export async function addGoal(input: {
  matchId: string;
  team: Team;
  scorerId: string | null;
  assistId: string | null;
  minute: number | null;
}): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.from("goals").insert({
    match_id: input.matchId,
    team: input.team,
    scorer_id: input.scorerId,
    assist_id: input.assistId,
    minute: input.minute,
  });
  if (error) return { error: "Greška pri unosu gola." };

  revalidatePath(`/matches/${input.matchId}`);
  revalidatePath("/");
  revalidatePath("/stats");
  return {};
}

export async function deleteGoal(id: string, matchId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from("goals").delete().eq("id", id);
  revalidatePath(`/matches/${matchId}`);
  revalidatePath("/");
  revalidatePath("/stats");
}

// ---------- Seasons ----------

const LOGO_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
const MAX_LOGO_BYTES = 1024 * 1024;

/** Učitava logo u Storage; vraća javni URL, null ako nema datoteke. */
async function uploadLogo(
  supabase: Awaited<ReturnType<typeof createClient>>,
  file: FormDataEntryValue | null,
): Promise<{ url?: string | null; error?: string }> {
  if (!(file instanceof File) || file.size === 0) return { url: null };
  const ext = LOGO_TYPES[file.type];
  if (!ext) return { error: "Logo mora biti PNG, JPG ili WebP." };
  if (file.size > MAX_LOGO_BYTES) return { error: "Logo je veći od 1 MB." };

  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("team-logos")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) return { error: "Upload loga nije uspio." };

  return {
    url: supabase.storage.from("team-logos").getPublicUrl(path).data.publicUrl,
  };
}

interface SeasonFields {
  name: string;
  starts_on: string;
  spid_name: string;
  spid_color: string;
  belo_name: string;
  belo_color: string;
}

function readSeasonFields(fd: FormData): SeasonFields | { error: string } {
  const f = (k: string) => String(fd.get(k) ?? "").trim();
  const fields = {
    name: f("name"),
    starts_on: f("starts_on"),
    spid_name: f("spid_name"),
    spid_color: f("spid_color").toLowerCase(),
    belo_name: f("belo_name"),
    belo_color: f("belo_color").toLowerCase(),
  };
  if (!fields.name) return { error: "Upiši ime sezone." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.starts_on))
    return { error: "Odaberi datum početka." };
  if (!fields.spid_name || !fields.belo_name)
    return { error: "Obje ekipe trebaju ime." };
  if (!HEX.test(fields.spid_color) || !HEX.test(fields.belo_color))
    return { error: "Neispravna boja ekipe." };
  return fields;
}

function seasonError(code: string | undefined): string {
  if (code === "23505") return "Sezona s tim imenom ili datumom već postoji.";
  if (code === "42501") return "Nemaš admin prava — prijavi se ponovno.";
  return "Greška pri spremanju sezone.";
}

export async function createSeason(
  _prev: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string }> {
  const fields = readSeasonFields(formData);
  if ("error" in fields) return fields;

  const supabase = await createClient();
  const spidLogo = await uploadLogo(supabase, formData.get("spid_logo"));
  if (spidLogo.error) return { error: spidLogo.error };
  const beloLogo = await uploadLogo(supabase, formData.get("belo_logo"));
  if (beloLogo.error) return { error: beloLogo.error };

  const { data: season, error } = await supabase
    .from("seasons")
    .insert({
      ...fields,
      spid_logo: spidLogo.url,
      belo_logo: beloLogo.url,
    })
    .select("id")
    .single();
  if (error || !season) return { error: seasonError(error?.code) };

  // Prenesi sastave iz neke prethodne sezone (opcionalno).
  const copyFrom = String(formData.get("copy_from") ?? "");
  if (copyFrom) {
    const { data: roster } = await supabase
      .from("season_players")
      .select("player_id, team")
      .eq("season_id", copyFrom);
    if (roster && roster.length > 0) {
      await supabase.from("season_players").insert(
        roster.map((r) => ({
          season_id: season.id,
          player_id: r.player_id,
          team: r.team,
        })),
      );
    }
  }

  revalidatePath("/", "layout");
  redirect(`/players?sezona=${season.id}`);
}

export async function updateSeason(
  id: string,
  _prev: { error?: string; ok?: boolean } | undefined,
  formData: FormData,
): Promise<{ error?: string; ok?: boolean }> {
  const fields = readSeasonFields(formData);
  if ("error" in fields) return fields;

  const supabase = await createClient();
  const patch: Record<string, string | null> = { ...fields };

  for (const side of ["spid", "belo"] as const) {
    const up = await uploadLogo(supabase, formData.get(`${side}_logo`));
    if (up.error) return { error: up.error };
    if (up.url) {
      patch[`${side}_logo`] = up.url;
      patch[`${side}_badge`] = null; // novi logo služi i za grb
    } else if (formData.get(`${side}_logo_remove`) === "on") {
      patch[`${side}_logo`] = null;
      patch[`${side}_badge`] = null;
    }
  }

  const { error } = await supabase.from("seasons").update(patch).eq("id", id);
  if (error) return { error: seasonError(error.code) };

  // Utakmice prate datume: one koje sada spadaju u drugu sezonu se ne sele
  // automatski — season_id ostaje kako je unesen.
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteSeason(id: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("season_id", id);
  if ((count ?? 0) > 0)
    return { error: "Sezona ima utakmice — ne može se obrisati." };

  const { error } = await supabase.from("seasons").delete().eq("id", id);
  if (error) return { error: seasonError(error.code) };
  revalidatePath("/", "layout");
  return {};
}
