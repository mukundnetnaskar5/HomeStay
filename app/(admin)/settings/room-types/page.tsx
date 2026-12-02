import { Suspense } from "react";
import Link from "next/link";
import { Plus, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { SubpageHeader } from "../_components/subpage-header";
import { setRoomTypeActive } from "./actions";

export default function RoomTypesPage() {
  return (
    <div className="space-y-5">
      <SubpageHeader
        title="Room types"
        description="Categories of rooms with capacity and amenities."
      />

      <Button render={<Link href="/settings/room-types/new" />} className="w-full">
        <Plus className="size-4" aria-hidden />
        Add room type
      </Button>

      <Suspense fallback={<ListSkeleton />}>
        <RoomTypeList />
      </Suspense>
    </div>
  );
}

async function RoomTypeList() {
  const supabase = await createClient();
  const { data: roomTypes } = await supabase
    .from("room_types")
    .select("id, name, capacity, is_active")
    .order("name");

  if (!roomTypes || roomTypes.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No room types yet. Add your first one above.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {roomTypes.map((rt) => (
        <li key={rt.id} className="rounded-lg border p-3">
          <div className="flex items-center gap-2">
            <Link
              href={`/settings/room-types/${rt.id}`}
              className="min-w-0 flex-1"
            >
              <span className="block truncate font-medium">
                {rt.name}
                {!rt.is_active ? (
                  <span className="ml-2 text-xs text-muted-foreground">
                    (inactive)
                  </span>
                ) : null}
              </span>
              <span className="block text-sm text-muted-foreground">
                Sleeps {rt.capacity}
              </span>
            </Link>
            <ChevronRight
              className="size-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </div>
          <div className="mt-2 flex justify-end">
            <form action={setRoomTypeActive}>
              <input type="hidden" name="id" value={rt.id} />
              <input
                type="hidden"
                name="active"
                value={(!rt.is_active).toString()}
              />
              <Button
                type="submit"
                variant={rt.is_active ? "ghost" : "secondary"}
                size="sm"
              >
                {rt.is_active ? "Deactivate" : "Activate"}
              </Button>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-2">
      {[0, 1].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );
}
