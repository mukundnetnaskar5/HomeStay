/** Shared shape for server-action results consumed by `useActionState`. */
export type ActionState = {
  ok: boolean;
  error: string | null;
};

export const idleState: ActionState = { ok: false, error: null };

/** Map common Postgres/PostgREST error codes to friendly messages. */
export function friendlyDbError(
  error: { code?: string; message?: string } | null,
  entity: string
): string | null {
  if (!error) return null;
  switch (error.code) {
    case "23505":
      return `A ${entity} with that name already exists.`;
    case "42501":
      return "You don't have permission to do that.";
    case "23503":
      return `This ${entity} is still referenced by other records.`;
    default:
      return error.message ?? "Something went wrong. Please try again.";
  }
}
