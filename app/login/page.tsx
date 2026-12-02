import { Suspense } from "react";
import { BrandLogo } from "@/components/brand";
import { LoginForm } from "./login-form";

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 bg-gradient-to-b from-primary/5 to-transparent px-6 py-12">
      <header className="space-y-4">
        <BrandLogo showTagline markClassName="size-11" />
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Sign in to your account
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage bookings, daily entries and checkout billing.
          </p>
        </div>
      </header>

      <Suspense fallback={<FormSkeleton />}>
        <LoginFormBoundary searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginFormBoundary({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { redirect } = await searchParams;
  return <LoginForm redirectTo={redirect} />;
}

function FormSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="h-[68px] animate-pulse rounded-lg bg-muted" />
      <div className="h-[68px] animate-pulse rounded-lg bg-muted" />
      <div className="mt-2 h-11 animate-pulse rounded-lg bg-muted" />
    </div>
  );
}
