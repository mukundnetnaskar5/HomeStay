"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { StatusBadge } from "./status-badge";

export type BookingItem = {
  id: string;
  guestName: string;
  guestCount: number;
  checkIn: string;
  checkOut: string;
  status: string;
  rooms: string;
};

export function BookingTabs({
  upcoming,
  past,
}: {
  upcoming: BookingItem[];
  past: BookingItem[];
}) {
  const t = useTranslations("bookings");
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const list = tab === "upcoming" ? upcoming : past;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl border bg-muted/40 p-1">
        <TabButton
          active={tab === "upcoming"}
          onClick={() => setTab("upcoming")}
          label={`${t("upcoming")} (${upcoming.length})`}
        />
        <TabButton
          active={tab === "past"}
          onClick={() => setTab("past")}
          label={`${t("past")} (${past.length})`}
        />
      </div>

      {list.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          {tab === "upcoming" ? t("empty") : "No past bookings yet."}
        </p>
      ) : (
        <ul className="space-y-2">
          {list.map((b) => (
            <li key={b.id}>
              <Link
                href={`/bookings/${b.id}`}
                className="block rounded-xl border p-3 transition-colors hover:bg-muted/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{b.guestName}</span>
                  <StatusBadge status={b.status} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {b.checkIn} → {b.checkOut} ·{" "}
                  {t("guests", { count: b.guestCount })}
                </p>
                {b.rooms ? (
                  <p className="truncate text-sm text-muted-foreground">
                    {b.rooms}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg py-2 text-sm font-medium transition-colors ${
        active
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {label}
    </button>
  );
}
