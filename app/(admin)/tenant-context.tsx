"use client";

import { createContext, useContext } from "react";
import type { CurrentMembership } from "@/lib/tenant";

/**
 * Session context for the admin portal. Populated by the admin layout (server)
 * and consumed by client components via `useTenant()`.
 */
const TenantContext = createContext<CurrentMembership | null>(null);

export function TenantProvider({
  value,
  children,
}: {
  value: CurrentMembership;
  children: React.ReactNode;
}) {
  return (
    <TenantContext.Provider value={value}>{children}</TenantContext.Provider>
  );
}

export function useTenant(): CurrentMembership {
  const ctx = useContext(TenantContext);
  if (!ctx) {
    throw new Error("useTenant must be used within the admin layout.");
  }
  return ctx;
}
