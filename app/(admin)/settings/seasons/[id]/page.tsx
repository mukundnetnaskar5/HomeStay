import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SubpageHeader } from "../../_components/subpage-header";
import { SeasonForm } from "../season-form";
import { updateSeason } from "../actions";

export default async function EditSeasonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: season } = await supabase
    .from("seasons")
    .select("id, name, start_date, end_date, is_default")
    .eq("id", id)
    .maybeSingle();

  if (!season) notFound();

  return (
    <div className="space-y-5">
      <SubpageHeader title="Edit season" />
      <SeasonForm
        action={updateSeason}
        mode="edit"
        initial={{
          id: season.id,
          name: season.name,
          startDate: season.start_date,
          endDate: season.end_date,
          isDefault: season.is_default,
        }}
      />
    </div>
  );
}
