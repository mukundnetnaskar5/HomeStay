import { Suspense } from "react";
import { redirect } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { getCurrentMembership } from "@/lib/tenant";
import { TenantProvider } from "./tenant-context";
import { BottomNav } from "./_components/bottom-nav";
import { LogoutButton } from "./_components/logout-button";
import { OfflineRefresher } from "./_components/offline-refresher";
import { SyncStatus } from "./_components/sync-status";

/**
 * Admin shell — mobile-first, auth-gated.
 *
 * The membership lookup reads request cookies (runtime data), so under Cache
 * Components it lives inside a <Suspense> boundary. The static shell is just
 * the outer frame; the authenticated content streams in once membership
 * resolves. The proxy already redirects unauthenticated users, and this is the
 * defense-in-depth check that also loads tenant/role into context.
 */
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background">
      <Suspense fallback={<AdminShellSkeleton />}>
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </div>
  );
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  const membership = await getCurrentMembership();
  if (!membership) {
    redirect("/login");
  }

  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
    <TenantProvider value={membership}>
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur print:hidden">
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold tracking-tight">
            {membership.tenant.name}
          </span>
          <span className="text-[11px] capitalize text-muted-foreground">
            {membership.role}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <SyncStatus />
          <LogoutButton />
        </div>
      </header>

      <main className="flex-1 px-4 py-5 pb-24">{children}</main>

      <BottomNav />
      <OfflineRefresher />
    </TenantProvider>
    </NextIntlClientProvider>
  );
}

function AdminShellSkeleton() {
  return (
    <>
      <div className="sticky top-0 z-10 flex h-14 items-center border-b bg-background px-4">
        <div className="h-5 w-32 animate-pulse rounded bg-muted" />
      </div>
      <div className="flex-1 px-4 py-5">
        <div className="h-24 animate-pulse rounded-lg bg-muted" />
      </div>
    </>
  );
}
