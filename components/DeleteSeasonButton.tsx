"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteSeason } from "@/lib/actions";

export default function DeleteSeasonButton({
  id,
  name,
}: {
  id: string;
  name: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => {
          if (confirm(`Obrisati sezonu „${name}”?`))
            startTransition(async () => {
              const res = await deleteSeason(id);
              if (res.error) setError(res.error);
            });
        }}
        disabled={pending}
        className="btn-quiet w-full px-4 py-2.5 text-sm font-medium text-muted transition-colors hover:border-loss hover:text-loss disabled:opacity-60"
      >
        <Trash2 size={15} />
        {pending ? "Brišem…" : "Obriši sezonu"}
      </button>
      {error && <p className="text-[13px] text-loss">{error}</p>}
    </div>
  );
}
