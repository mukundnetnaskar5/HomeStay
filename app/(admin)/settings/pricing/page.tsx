import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SubpageHeader } from "../_components/subpage-header";
import { PricingCard } from "./pricing-card";

export default function PricingPage() {
  return (
    <div className="space-y-5">
      <SubpageHeader
        title="Pricing"
        description="Set the nightly rate for each room type in each season."
      />
      <Suspense fallback={<Skeleton />}>
        <PricingGrid />
      </Suspense>
    </div>
  );
}

async function PricingGrid() {
  const supabase = await createClient();

  const [{ data: roomTypes }, { data: seasons }, { data: rates }] =
    await Promise.all([
      supabase
        .from("room_types")
        .select("id, name")
        .eq("is_active", true)
        .order("name"),
      supabase
        .from("seasons")
        .select("id, name, is_default")
        .order("is_default", { ascending: false })
        .order("start_date", { ascending: true, nullsFirst: true }),
      supabase
        .from("room_type_rates")
        .select("room_type_id, season_id, nightly_rate"),
    ]);

  if (!roomTypes || roomTypes.length === 0 || !seasons || seasons.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        <p>You need at least one active room type and one season first.</p>
        <p className="mt-2">
          Add{" "}
          <Link href="/settings/room-types" className="underline">
            room types
          </Link>{" "}
          and{" "}
          <Link href="/settings/seasons" className="underline">
            seasons
          </Link>
          .
        </p>
      </div>
    );
  }

  const seasonOptions = seasons.map((s) => ({
    id: s.id,
    name: s.name,
    isDefault: s.is_default,
  }));

  return (
    <div className="space-y-3">
      {roomTypes.map((rt) => {
        const rateMap: Record<string, number> = {};
        for (const r of rates ?? []) {
          if (r.room_type_id === rt.id) rateMap[r.season_id] = r.nightly_rate;
        }
        return (
          <PricingCard
            key={rt.id}
            roomTypeId={rt.id}
            roomTypeName={rt.name}
            seasons={seasonOptions}
            rates={rateMap}
          />
        );
      })}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-3">
      {[0, 1].map((i) => (
        <div key={i} className="h-40 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}
