import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Season } from "@/lib/types";

/** Sve sezone, najnovija prva. Keširano po zahtjevu. */
export const getSeasons = cache(async (): Promise<Season[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("seasons")
    .select("*")
    .order("starts_on", { ascending: false });
  return (data ?? []) as Season[];
});

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Sezona u koju pada datum: zadnja koja je počela do tog dana. */
export function seasonForDate(
  seasons: Season[],
  date: string,
): Season | null {
  return (
    seasons.find((s) => s.starts_on <= date) ??
    seasons[seasons.length - 1] ??
    null
  );
}

/** Aktualna sezona (danas). Buduća sezona postaje aktualna na dan početka. */
export async function getCurrentSeason(): Promise<Season | null> {
  return seasonForDate(await getSeasons(), today());
}

export const ALL_SEASONS = "sve";

export interface SeasonSelection {
  seasons: Season[];
  current: Season | null;
  /** null = „Sve sezone”. */
  selected: Season | null;
  all: boolean;
}

/** Tumači ?sezona= parametar: id sezone, „sve” ili ništa (= aktualna). */
export async function resolveSeason(
  param: string | string[] | undefined,
): Promise<SeasonSelection> {
  const seasons = await getSeasons();
  const current = seasonForDate(seasons, today());
  const value = Array.isArray(param) ? param[0] : param;

  if (value === ALL_SEASONS) {
    return { seasons, current, selected: null, all: true };
  }
  const picked = value ? seasons.find((s) => s.id === value) : undefined;
  return { seasons, current, selected: picked ?? current, all: false };
}
