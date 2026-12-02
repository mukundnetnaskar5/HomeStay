"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  CalendarDays,
  LayoutDashboard,
  Mic,
  Settings,
  UtensilsCrossed,
} from "lucide-react";

const navItems = [
  { href: "/dashboard", key: "home", icon: LayoutDashboard },
  { href: "/bookings", key: "bookings", icon: CalendarDays },
  { href: "/menu", key: "menu", icon: UtensilsCrossed },
  { href: "/settings", key: "settings", icon: Settings },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const voiceActive = pathname === "/voice" || pathname.startsWith("/voice/");

  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto flex h-16 w-full max-w-md items-center justify-around border-t bg-background/95 backdrop-blur print:hidden">
      {navItems.slice(0, 2).map((item) => (
        <NavLink
          key={item.href}
          href={item.href}
          label={t(item.key)}
          icon={item.icon}
          pathname={pathname}
        />
      ))}

      {/* Raised center voice button */}
      <Link
        href="/voice"
        aria-label="Voice entry"
        className="flex flex-1 flex-col items-center"
      >
        <span
          className={`-mt-6 flex size-14 items-center justify-center rounded-full shadow-lg ring-4 ring-background transition-colors ${
            voiceActive
              ? "bg-primary text-primary-foreground"
              : "bg-primary text-primary-foreground hover:bg-primary/90"
          }`}
        >
          <Mic className="size-6" aria-hidden />
        </span>
        <span
          className={`mt-0.5 text-xs ${
            voiceActive ? "text-foreground" : "text-muted-foreground"
          }`}
        >
          {t("voice")}
        </span>
      </Link>

      {navItems.slice(2).map((item) => (
        <NavLink
          key={item.href}
          href={item.href}
          label={t(item.key)}
          icon={item.icon}
          pathname={pathname}
        />
      ))}
    </nav>
  );
}

function NavLink({
  href,
  label,
  icon: Icon,
  pathname,
}: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  pathname: string;
}) {
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      className={`flex flex-1 flex-col items-center gap-1 py-2 text-xs transition-colors ${
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      <Icon className="size-5" aria-hidden />
      <span>{label}</span>
    </Link>
  );
}
