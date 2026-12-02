"use client";

import { useEffect } from "react";
import { refreshOfflineCache } from "@/lib/offline/sync";
import { flushOutbox } from "@/lib/offline/sync-engine";
import { pendingCount } from "@/lib/offline/outbox";

/**
 * Keeps the offline mirror in sync: pushes queued writes then refreshes the
 * local cache — on mount, whenever the device comes back online, and
 * periodically while there are pending changes (acts as retry/backoff).
 * Renders nothing.
 */
export function OfflineRefresher() {
  useEffect(() => {
    const run = async () => {
      try {
        await flushOutbox();
        await refreshOfflineCache();
      } catch {
        // Non-fatal; will retry.
      }
    };

    run();
    window.addEventListener("online", run);

    const interval = setInterval(async () => {
      try {
        if (navigator.onLine && (await pendingCount()) > 0) await run();
      } catch {
        // ignore
      }
    }, 20000);

    return () => {
      window.removeEventListener("online", run);
      clearInterval(interval);
    };
  }, []);

  return null;
}
