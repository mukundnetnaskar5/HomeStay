import { House } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Product brand. Set NEXT_PUBLIC_BRAND_NAME / NEXT_PUBLIC_BRAND_TAGLINE to
 * rebrand the whole app (login, dashboard, installed app name) — e.g. set it to
 * the homestay's own name for a single-property deployment.
 */
export const BRAND_NAME = process.env.NEXT_PUBLIC_BRAND_NAME || "Aangan";
export const BRAND_TAGLINE =
  process.env.NEXT_PUBLIC_BRAND_TAGLINE || "Homestay manager";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-sm",
        className ?? "size-9"
      )}
    >
      <House className="size-1/2" aria-hidden />
    </span>
  );
}

export function BrandLogo({
  showTagline = false,
  markClassName,
}: {
  showTagline?: boolean;
  markClassName?: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <BrandMark className={markClassName} />
      <div className="leading-tight">
        <div className="font-semibold tracking-tight">{BRAND_NAME}</div>
        {showTagline ? (
          <div className="text-xs text-muted-foreground">{BRAND_TAGLINE}</div>
        ) : null}
      </div>
    </div>
  );
}
