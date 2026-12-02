"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { signOut } from "../actions";

export function LogoutButton() {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      aria-label="Sign out"
      disabled={pending}
      onClick={() => startTransition(() => signOut())}
      className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
    >
      <LogOut className="size-4" aria-hidden />
      <span>{pending ? "Signing out…" : "Sign out"}</span>
    </button>
  );
}
