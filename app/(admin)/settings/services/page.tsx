import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { SERVICE_UNITS } from "@/lib/locales";
import { SubpageHeader } from "../_components/subpage-header";

const UNIT_LABEL = Object.fromEntries(
  SERVICE_UNITS.map((u) => [u.value, u.label])
);

export default function ServicesPage() {
  return (
    <div className="space-y-5">
      <SubpageHeader
        title="Services"
        description="Extra services with seasonal prices (laundry, pickup, etc.)."
      />

      <Button render={<Link href="/settings/services/new" />} className="w-full">
        <Plus className="size-4" aria-hidden />
        Add service
      </Button>

      <Suspense fallback={<Skeleton />}>
        <ServiceList />
      </Suspense>
    </div>
  );
}

async function ServiceList() {
  const supabase = await createClient();
  const { data: services } = await supabase
    .from("services")
    .select("id, name, unit, is_active")
    .order("name");

  if (!services || services.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No services yet. Add your first one above.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {services.map((s) => (
        <li key={s.id}>
          <Link
            href={`/settings/services/${s.id}`}
            className="flex items-center gap-2 rounded-lg border p-3 transition-colors hover:bg-muted/50"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">
                {s.name}
                {!s.is_active ? (
                  <span className="ml-2 text-xs text-muted-foreground">
                    (inactive)
                  </span>
                ) : null}
              </span>
              <span className="block text-sm text-muted-foreground">
                {UNIT_LABEL[s.unit] ?? s.unit}
              </span>
            </span>
            <ChevronRight
              className="size-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Skeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );
}
