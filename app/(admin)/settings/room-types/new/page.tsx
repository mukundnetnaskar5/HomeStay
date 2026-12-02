import { createClient } from "@/lib/supabase/server";
import { SubpageHeader } from "../../_components/subpage-header";
import { RoomTypeForm } from "../room-type-form";
import { createRoomType } from "../actions";

export default async function NewRoomTypePage() {
  const supabase = await createClient();
  const { data: amenities } = await supabase
    .from("amenities")
    .select("id, name")
    .eq("is_active", true)
    .order("name");

  return (
    <div className="space-y-5">
      <SubpageHeader title="New room type" />
      <RoomTypeForm
        action={createRoomType}
        mode="create"
        amenities={amenities ?? []}
      />
    </div>
  );
}
