import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { CalendarDays, ChevronRight, Mic, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMembership } from "@/lib/tenant";
import { StatusBadge } from "../bookings/status-badge";

export default async function DashboardPage() {
  const t = await getTranslations("dashboard");
  const membership = await getCurrentMembership();
  const tenant = membership?.tenant;
  const cover = tenant?.coverImageUrl ?? null;

  return (
    <div className="space-y-5">
      <div
        className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/20 to-primary/5 p-5"
        style={
          cover
            ? {
                backgroundImage: `linear-gradient(to top, rgba(0,0,0,0.65), rgba(0,0,0,0.15)), url(${cover})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }
            : undefined
        }
      >
        <div className={cover ? "text-white" : ""}>
          <p
            className={`text-xs font-medium ${cover ? "text-white/80" : "text-muted-foreground"}`}
          >
            {t("title")}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {tenant?.name ?? "Homestay"}
          </h1>
          <p
            className={`text-sm ${cover ? "text-white/85" : "text-muted-foreground"}`}
          >
            {t("subtitle")}
          </p>
        </div>
      </div>

      <Link
        href="/voice"
        className="flex items-center gap-4 rounded-2xl border bg-gradient-to-br from-primary/10 to-transparent p-5 transition-colors hover:from-primary/15"
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
          <Mic className="size-6" aria-hidden />
        </span>
        <span>
          <span className="block font-medium">{t("voiceEntry")}</span>
          <span className="block text-sm text-muted-foreground">
            {t("voiceEntryDesc")}
          </span>
        </span>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/bookings/new"
          className="flex flex-col gap-2 rounded-xl border p-4 transition-colors hover:bg-muted/50"
        >
          <Plus className="size-5 text-muted-foreground" aria-hidden />
          <span className="text-sm font-medium">{t("newBooking")}</span>
        </Link>
        <Link
          href="/bookings"
          className="flex flex-col gap-2 rounded-xl border p-4 transition-colors hover:bg-muted/50"
        >
          <CalendarDays className="size-5 text-muted-foreground" aria-hidden />
          <span className="text-sm font-medium">{t("allBookings")}</span>
        </Link>
      </div>

      <Suspense fallback={<Skeleton />}>
        <UpcomingBookings />
      </Suspense>
    </div>
  );
}

async function UpcomingBookings() {
  await connection();
  const today = new Date().toISOString().slice(0, 10);

  const [tb, supabase] = [
    await getTranslations("bookings"),
    await createClient(),
  ];

  const { data } = await supabase
    .from("bookings")
    .select("id, guest_name, guest_count, check_in, check_out, status")
    .in("status", ["confirmed", "checked_in"])
    .gte("check_out", today)
    .order("check_in", { ascending: true })
    .limit(5);

  const bookings = data ?? [];

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {tb("upcoming")}
        </h2>
        <Link
          href="/bookings"
          className="text-xs text-primary hover:underline"
        >
          {tb("title")}
        </Link>
      </div>

      {bookings.length === 0 ? (
        <p className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
          {tb("empty")}
        </p>
      ) : (
        <ul className="space-y-2">
          {bookings.map((b) => (
            <li key={b.id}>
              <Link
                href={`/bookings/${b.id}`}
                className="flex items-center gap-2 rounded-xl border p-3 transition-colors hover:bg-muted/50"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{b.guest_name}</span>
                    <StatusBadge status={b.status} />
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {b.check_in} → {b.check_out} ·{" "}
                    {tb("guests", { count: b.guest_count })}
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
      )}
    </section>
  );
}

function Skeleton() {
  return (
    <div className="space-y-2">
      {[0, 1].map((i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}
