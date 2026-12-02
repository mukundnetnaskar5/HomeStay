import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { SubpageHeader } from "../../_components/subpage-header";
import { ServiceForm } from "../service-form";
import { updateService, setServiceActive } from "../actions";

export default async function EditServicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: service }, { data: seasons }] = await Promise.all([
    supabase
      .from("services")
      .select(
        "id, name, unit, is_active, service_names(locale, display_name), service_prices(season_id, price)"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("seasons")
      .select("id, name, is_default")
      .order("is_default", { ascending: false })
      .order("start_date", { ascending: true, nullsFirst: true }),
  ]);

  if (!service) notFound();

  const names: Record<string, string> = {};
  for (const n of service.service_names) names[n.locale] = n.display_name;
  const prices: Record<string, number> = {};
  for (const p of service.service_prices) prices[p.season_id] = p.price;

  return (
    <div className="space-y-5">
      <SubpageHeader title="Edit service" />

      <ServiceForm
        action={updateService}
        mode="edit"
        seasons={(seasons ?? []).map((s) => ({
          id: s.id,
          name: s.name,
          isDefault: s.is_default,
        }))}
        initial={{
          id: service.id,
          name: service.name,
          unit: service.unit,
          names,
          prices,
        }}
      />

      <div className="flex items-center justify-between rounded-lg border p-3">
        <span className="text-sm text-muted-foreground">
          {service.is_active
            ? "This service is active."
            : "This service is inactive."}
        </span>
        <form action={setServiceActive}>
          <input type="hidden" name="id" value={service.id} />
          <input
            type="hidden"
            name="active"
            value={(!service.is_active).toString()}
          />
          <Button
            type="submit"
            variant={service.is_active ? "ghost" : "secondary"}
            size="sm"
          >
            {service.is_active ? "Deactivate" : "Activate"}
          </Button>
        </form>
      </div>
    </div>
  );
}
