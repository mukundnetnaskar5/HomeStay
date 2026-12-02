import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { SubpageHeader } from "../_components/subpage-header";
import { CreateAmenityForm, AmenityRow } from "./amenity-forms";

export default function AmenitiesPage() {
  return (
    <div className="space-y-5">
      <SubpageHeader
        title="Amenities"
        description="These can be attached to room types."
      />
      <CreateAmenityForm />
      <Suspense fallback={<ListSkeleton />}>
        <AmenityList />
      </Suspense>
    </div>
  );
}

async function AmenityList() {
  const supabase = await createClient();
  const { data: amenities } = await supabase
    .from("amenities")
    .select("id, name, is_active")
    .order("name");

  if (!amenities || amenities.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No amenities yet. Add your first one above.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {amenities.map((a) => (
        <AmenityRow
          key={a.id}
          id={a.id}
          name={a.name}
          isActive={a.is_active}
        />
      ))}
    </ul>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );
}
