import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  BedDouble,
  CalendarRange,
  ChevronRight,
  ConciergeBell,
  DoorOpen,
  IndianRupee,
  ImageIcon,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { LanguageSwitcher } from "./language-switcher";

const sections = [
  {
    href: "/settings/branding",
    label: "Property profile",
    description: "Homestay name and header photo.",
    icon: ImageIcon,
  },
  {
    href: "/settings/room-types",
    label: "Room types",
    description: "Define categories of rooms, capacity and amenities.",
    icon: BedDouble,
  },
  {
    href: "/settings/rooms",
    label: "Rooms",
    description: "Add individual rooms and assign them a type.",
    icon: DoorOpen,
  },
  {
    href: "/settings/amenities",
    label: "Amenities",
    description: "Maintain the list of amenities for your property.",
    icon: Sparkles,
  },
  {
    href: "/settings/seasons",
    label: "Seasons",
    description: "Date ranges with their own rates, plus a base season.",
    icon: CalendarRange,
  },
  {
    href: "/settings/pricing",
    label: "Pricing",
    description: "Nightly rate per room type for each season.",
    icon: IndianRupee,
  },
  {
    href: "/menu",
    label: "Menu items",
    description: "Food and drink items with seasonal prices.",
    icon: UtensilsCrossed,
  },
  {
    href: "/settings/services",
    label: "Services",
    description: "Extra services like laundry, pickup and activities.",
    icon: ConciergeBell,
  },
];

export default async function SettingsPage() {
  const t = await getTranslations("settings");
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">
          Configure your property and preferences.
        </p>
      </div>

      <div className="flex items-center justify-between rounded-xl border bg-card p-4">
        <div className="min-w-0">
          <p className="font-medium">{t("language")}</p>
          <p className="text-sm text-muted-foreground">{t("languageDesc")}</p>
        </div>
        <LanguageSwitcher />
      </div>

      <div className="flex flex-col gap-3">
        {sections.map(({ href, label, description, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{label}</span>
              <span className="block text-sm text-muted-foreground">
                {description}
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        ))}
      </div>
    </div>
  );
}
