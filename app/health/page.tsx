/**
 * Health check page.
 *
 * Confirms the app builds and runs, and that the expected environment
 * variables are present. It only reports whether each key is *configured*
 * (a boolean) and never prints any secret value.
 */

type CheckStatus = { label: string; ok: boolean };

function getEnvChecks(): CheckStatus[] {
  return [
    {
      label: "Supabase URL",
      ok: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    },
    {
      label: "Supabase publishable key",
      ok: Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
    },
    {
      label: "Supabase secret key (server only)",
      ok: Boolean(process.env.SUPABASE_SECRET_KEY),
    },
    {
      label: "Groq API key (server only)",
      ok: Boolean(process.env.GROQ_API_KEY),
    },
  ];
}

export default function HealthPage() {
  const checks = getEnvChecks();
  const allOk = checks.every((c) => c.ok);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-6 py-12">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">System status</h1>
        <p className="text-sm text-muted-foreground">
          App is running. Environment configuration below.
        </p>
      </header>

      <div
        className={`rounded-lg border p-4 text-sm font-medium ${
          allOk
            ? "border-green-600/30 bg-green-600/10 text-green-700 dark:text-green-400"
            : "border-amber-600/30 bg-amber-600/10 text-amber-700 dark:text-amber-400"
        }`}
      >
        {allOk
          ? "All environment variables are configured."
          : "Some environment variables are missing. Check your .env.local file."}
      </div>

      <ul className="divide-y rounded-lg border">
        {checks.map((check) => (
          <li
            key={check.label}
            className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
          >
            <span>{check.label}</span>
            <span
              className={
                check.ok
                  ? "text-green-600 dark:text-green-400"
                  : "text-amber-600 dark:text-amber-400"
              }
            >
              {check.ok ? "configured" : "missing"}
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
