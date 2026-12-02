/**
 * Public marketing shell for a single tenant (homestay).
 *
 * Kept free of runtime data so it can be part of the static shell. The
 * per-tenant content streams inside the page via its own Suspense boundary.
 */
export default function PublicTenantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">{children}</div>
  );
}
