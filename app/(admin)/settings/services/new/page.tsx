import { createClient } from "@/lib/supabase/server";
import { SubpageHeader } from "../../_components/subpage-header";
import { ServiceForm } from "../service-form";
import { createService } from "../actions";

export default async function NewServicePage() {
  const supabase = await createClient();
  const { data: seasons } = await supabase
    .from("seasons")
    .select("id, name, is_default")
    .order("is_default", { ascending: false })
    .order("start_date", { ascending: true, nullsFirst: true });

  return (
    <div className="space-y-5">
      <SubpageHeader title="New service" />
      <ServiceForm
        action={createService}
        mode="create"
        seasons={(seasons ?? []).map((s) => ({
          id: s.id,
          name: s.name,
          isDefault: s.is_default,
        }))}
      />
    </div>
  );
}
