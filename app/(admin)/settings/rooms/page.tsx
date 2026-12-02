import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { SubpageHeader } from "../_components/subpage-header";
import { CreateRoomForm, RoomRow } from "./room-forms";

export default function RoomsPage() {
  return (
    <div className="space-y-5">
      <SubpageHeader
        title="Rooms"
        description="Individual rooms, each assigned to a room type."
      />
      <Suspense fallback={<Skeleton />}>
        <RoomsManager />
      </Suspense>
    </div>
  );
}

async function RoomsManager() {
  const supabase = await createClient();

  const [{ data: rooms }, { data: roomTypes }] = await Promise.all([
    supabase
      .from("rooms")
      .select("id, name, room_type_id, is_active")
      .order("name"),
    supabase.from("room_types").select("id, name, is_active").order("name"),
  ]);

  const allTypes = (roomTypes ?? []).map((rt) => ({
    id: rt.id,
    name: rt.is_active ? rt.name : `${rt.name} (inactive)`,
  }));
  const activeTypes = (roomTypes ?? [])
    .filter((rt) => rt.is_active)
    .map((rt) => ({ id: rt.id, name: rt.name }));

  return (
    <div className="space-y-4">
      <CreateRoomForm roomTypes={activeTypes} />

      {!rooms || rooms.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No rooms yet. Add your first one above.
        </p>
      ) : (
        <ul className="space-y-2">
          {rooms.map((r) => (
            <RoomRow
              key={r.id}
              id={r.id}
              name={r.name}
              roomTypeId={r.room_type_id}
              isActive={r.is_active}
              roomTypes={allTypes}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-28 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );
}
