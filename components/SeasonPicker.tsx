"use client";

import { usePathname, useRouter } from "next/navigation";
import { CalendarRange, ChevronDown } from "lucide-react";

/** Odabir sezone; mijenja ?sezona= u URL-u trenutne stranice. */
export default function SeasonPicker({
  seasons,
  value,
  currentId,
  allowAll = true,
}: {
  seasons: { id: string; name: string }[];
  value: string; // id ili "sve"
  currentId: string | null;
  allowAll?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();

  if (seasons.length < 2 && !allowAll) return null;

  return (
    <label className="chip press relative cursor-pointer">
      <CalendarRange size={13} />
      <select
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          router.push(v === currentId ? pathname : `${pathname}?sezona=${v}`);
        }}
        className="cursor-pointer appearance-none bg-transparent pr-4 outline-none"
        aria-label="Sezona"
      >
        {seasons.map((s) => (
          <option key={s.id} value={s.id} className="bg-background">
            {s.name}
          </option>
        ))}
        {allowAll && seasons.length > 1 && (
          <option value="sve" className="bg-background">
            Sve sezone
          </option>
        )}
      </select>
      <ChevronDown size={12} className="pointer-events-none absolute right-2" />
    </label>
  );
}
