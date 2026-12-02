import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { SubpageHeader } from "../../_components/subpage-header";
import { RoomTypeForm } from "../room-type-form";
import { updateRoomType, setRoomTypeActive } from "../actions";

export default async function EditRoomTypePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: rt } = await supabase
    .from("room_types")
    .select(
      "id, name, description, capacity, is_active, room_type_amenities(amenities(id, name))"
    )
    .eq("id", id)
    .maybeSingle();

  if (!rt) notFound();

  const selected = rt.room_type_amenities
    .map((j) => j.amenities)
    .filter((a): a is { id: string; name: string } => Boolean(a));
  const selectedIds = selected.map((a) => a.id);

  const { data: active } = await supabase
    .from("amenities")
    .select("id, name")
    .eq("is_active", true)
    .order("name");

  // Options = active amenities ∪ currently-selected (even if later deactivated).
  const byId = new Map<string, { id: string; name: string }>();
  for (const a of active ?? []) byId.set(a.id, a);
  for (const a of selected) byId.set(a.id, a);
  const options = [...byId.values()].sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  return (
    <div className="space-y-5">
      <SubpageHeader title="Edit room type" />

      <RoomTypeForm
        action={updateRoomType}
        mode="edit"
        amenities={options}
        initial={{
          id: rt.id,
          name: rt.name,
          description: rt.description,
          capacity: rt.capacity,
          amenityIds: selectedIds,
        }}
      />

      <div className="flex items-center justify-between rounded-lg border p-3">
        <span className="text-sm text-muted-foreground">
          {rt.is_active ? "This room type is active." : "This room type is inactive."}
        </span>
        <form action={setRoomTypeActive}>
          <input type="hidden" name="id" value={rt.id} />
          <input type="hidden" name="active" value={(!rt.is_active).toString()} />
          <Button
            type="submit"
            variant={rt.is_active ? "ghost" : "secondary"}
            size="sm"
          >
            {rt.is_active ? "Deactivate" : "Activate"}
          </Button>
        </form>
      </div>
    </div>
  );
}
