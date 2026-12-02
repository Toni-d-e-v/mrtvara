import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SeasonTeams, Team } from "@/lib/types";

export type OgLogos = Partial<Record<Team, string>>;

const cache = new Map<string, string | null>();

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

/**
 * Logo kao data-URI. `next/og` ne može učitati relativne putanje, pa se
 * lokalni PNG-ovi iz /public čitaju s diska, a oni iz Storagea skidaju.
 * Ako ne uspije, vraća null i kartica crta monogram.
 */
async function loadLogo(src: string | null): Promise<string | null> {
  if (!src) return null;
  if (cache.has(src)) return cache.get(src)!;

  let out: string | null = null;
  try {
    if (src.startsWith("/")) {
      const file = path.join(process.cwd(), "public", path.normalize(src));
      const mime = MIME[path.extname(file).toLowerCase()] ?? "image/png";
      out = `data:${mime};base64,${(await readFile(file)).toString("base64")}`;
    } else {
      const res = await fetch(src);
      if (res.ok) {
        const mime = res.headers.get("content-type") ?? "image/png";
        if (mime.startsWith("image/") && !mime.includes("svg")) {
          const buf = Buffer.from(await res.arrayBuffer());
          out = `data:${mime};base64,${buf.toString("base64")}`;
        }
      }
    }
  } catch {
    out = null;
  }

  cache.set(src, out);
  return out;
}

export async function ogLogos(teams: SeasonTeams): Promise<OgLogos> {
  const [spid, belo] = await Promise.all([
    loadLogo(teams.SPID.logo),
    loadLogo(teams.BELO.logo),
  ]);
  return { SPID: spid ?? undefined, BELO: belo ?? undefined };
}
