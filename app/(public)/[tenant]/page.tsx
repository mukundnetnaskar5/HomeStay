import { Suspense } from "react";

/**
 * Public homestay page (placeholder).
 *
 * The static parts render immediately; the tenant-specific heading streams in
 * behind a Suspense boundary, which keeps the route's static shell intact
 * under Cache Components.
 */
export default function PublicTenantPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-6 py-12">
      <Suspense fallback={<HeadingSkeleton />}>
        <TenantHeading params={params} />
      </Suspense>

      <p className="mt-4 text-muted-foreground">
        This public page will showcase the property, rooms, photos and videos,
        with a WhatsApp inquiry button. Built in a later phase.
      </p>
    </main>
  );
}

async function TenantHeading({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant } = await params;
  return (
    <h1 className="text-3xl font-semibold tracking-tight capitalize">
      {tenant.replace(/-/g, " ")}
    </h1>
  );
}

function HeadingSkeleton() {
  return <div className="h-9 w-48 animate-pulse rounded bg-muted" />;
}
