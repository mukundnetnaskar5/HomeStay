import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col justify-center gap-8 bg-gradient-to-b from-primary/5 to-transparent px-6 py-12">
      <BrandLogo showTagline markClassName="size-11" />
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">
          Run your homestay without the notebook.
        </h1>
        <p className="text-balance text-muted-foreground">
          Record bookings, meals and extra services, then generate an accurate
          checkout bill in seconds. Showcase your property online too.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Button render={<Link href="/dashboard" />} size="lg">
          Open admin
        </Button>
        <Button render={<Link href="/health" />} variant="outline" size="lg">
          System status
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        Bookings, meals, services and checkout billing — with voice entry in
        your language.
      </p>
    </main>
  );
}
