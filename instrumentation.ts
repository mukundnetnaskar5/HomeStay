/**
 * Server startup hook.
 *
 * Node.js versions below 22 do not expose a global `WebSocket`, which the
 * Supabase client requires when it initializes (it sets up a realtime client
 * eagerly even though we don't use realtime). This polyfills it for the Node
 * server runtime. Safe to remove once the project runs on Node 22+.
 */
export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    typeof (globalThis as { WebSocket?: unknown }).WebSocket === "undefined"
  ) {
    const { WebSocket } = await import("ws");
    (globalThis as { WebSocket?: unknown }).WebSocket =
      WebSocket as unknown as typeof globalThis.WebSocket;
  }
}
