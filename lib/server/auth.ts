import "server-only";
import { getCurrentMembership, type CurrentMembership } from "@/lib/tenant";

/** Ensures a signed-in member exists; throws otherwise. */
export async function requireMembership(): Promise<CurrentMembership> {
  const membership = await getCurrentMembership();
  if (!membership) {
    throw new Error("You must be signed in.");
  }
  return membership;
}

/** Ensures the current user is an owner of their tenant. */
export async function requireOwner(): Promise<CurrentMembership> {
  const membership = await requireMembership();
  if (membership.role !== "owner") {
    throw new Error("Owner access is required for this action.");
  }
  return membership;
}
