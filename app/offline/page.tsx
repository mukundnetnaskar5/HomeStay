import { WifiOff } from "lucide-react";
import { BrandLogo } from "@/components/brand";

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-6 px-6 py-12 text-center">
      <BrandLogo showTagline markClassName="size-11" />
      <div className="flex size-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <WifiOff className="size-7" aria-hidden />
      </div>
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">You&apos;re offline</h1>
        <p className="text-sm text-muted-foreground">
          No internet connection right now. Reconnect to load fresh data — any
          entries you made offline will sync automatically.
        </p>
      </div>
    </main>
  );
}
