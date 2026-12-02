import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { VoiceStudio } from "./voice-studio";

export default function VoicePage() {
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Voice entry</h1>
        <p className="text-sm text-muted-foreground">
          Speak in Marathi, Hindi or English. Review what was heard, then
          confirm.
        </p>
      </div>
      <Suspense fallback={<Skeleton />}>
        <VoiceStudioLoader />
      </Suspense>
    </div>
  );
}

async function VoiceStudioLoader() {
  await connection();
  const today = new Date().toISOString().slice(0, 10);

  const supabase = await createClient();
  const [{ data: bookings }, { data: menuItems }, { data: services }] =
    await Promise.all([
      supabase
        .from("bookings")
        .select("id, guest_name, check_in, check_out")
        .in("status", ["confirmed", "checked_in"])
        .order("check_in", { ascending: true }),
      supabase
        .from("menu_items")
        .select("id, name")
        .eq("is_active", true)
        .order("name"),
      supabase
        .from("services")
        .select("id, name")
        .eq("is_active", true)
        .order("name"),
    ]);

  const bookingOptions = (bookings ?? []).map((b) => ({
    id: b.id,
    label: `${b.guest_name} · ${b.check_in}→${b.check_out}`,
  }));

  return (
    <VoiceStudio
      today={today}
      bookings={bookingOptions}
      menuItems={menuItems ?? []}
      services={services ?? []}
    />
  );
}

function Skeleton() {
  return <div className="h-80 animate-pulse rounded-2xl bg-muted" />;
}
