import { House } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Product brand. Rename `BRAND_NAME` to rebrand the whole app in one place.
 */
export const BRAND_NAME = "Aangan";
export const BRAND_TAGLINE = "Homestay manager";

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
