import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { SubpageHeader } from "../_components/subpage-header";
import { SeasonForm } from "./season-form";
import { createSeason } from "./actions";
import { DeleteSeasonButton } from "./delete-season-button";

export default function SeasonsPage() {
  return (
    <div className="space-y-5">
      <SubpageHeader
        title="Seasons"
        description="Define date ranges with their own rates. The default/base season applies to any date not covered by a dated season."
      />
      <SeasonForm action={createSeason} mode="create" />
      <Suspense fallback={<Skeleton />}>
        <SeasonList />
      </Suspense>
    </div>
  );
}

async function SeasonList() {
  const supabase = await createClient();
  const { data: seasons } = await supabase
    .from("seasons")
    .select("id, name, start_date, end_date, is_default")
    .order("is_default", { ascending: false })
    .order("start_date", { ascending: true, nullsFirst: true });

  if (!seasons || seasons.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No seasons yet. Add a default/base season to get started.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {seasons.map((s) => (
        <li
          key={s.id}
          className="flex items-center justify-between gap-2 rounded-lg border p-3"
        >
          <div className="min-w-0">
            <p className="truncate font-medium">
              {s.name}
              {s.is_default ? (
                <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                  default
                </span>
              ) : null}
            </p>
            <p className="text-sm text-muted-foreground">
              {s.is_default
                ? "Applies to uncovered dates"
                : `${s.start_date} → ${s.end_date}`}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              render={<Link href={`/settings/seasons/${s.id}`} />}
              variant="outline"
              size="sm"
            >
              Edit
            </Button>
            <DeleteSeasonButton id={s.id} name={s.name} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Skeleton() {
  return (
    <div className="space-y-2">
      {[0, 1].map((i) => (
        <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );
}
