"use client";

import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  AlertTriangle,
  Check,
  CloudOff,
  RefreshCw,
} from "lucide-react";
import { getDb } from "@/lib/offline/db";
import { getLastSync } from "@/lib/offline/sync";
import { refreshOfflineCache } from "@/lib/offline/sync";
import { flushOutbox } from "@/lib/offline/sync-engine";
import { createClient } from "@/lib/supabase/client";

export function SyncStatus() {
  const [online, setOnline] = useState(true);
  const [open, setOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState(0);

  const pending = useLiveQuery(
    async () => getDb().outbox.where("status").notEqual("synced").count(),
    [],
    0
  );
  const failed = useLiveQuery(
    async () => getDb().outbox.where("status").equals("error").count(),
    [],
    0
  );

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  async function loadMeta() {
    setLastSync(await getLastSync());
    try {
      const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const { count } = await createClient()
        .from("sync_log")
        .select("id", { count: "exact", head: true })
        .eq("resolution", "discarded_stale")
        .gte("created_at", since);
      setConflicts(count ?? 0);
    } catch {
      // ignore (offline)
    }
  }

  useEffect(() => {
    void loadMeta();
  }, []);

  async function syncNow() {
    if (!navigator.onLine || syncing) return;
    setSyncing(true);
    try {
      await flushOutbox();
      await refreshOfflineCache();
      await loadMeta();
    } finally {
      setSyncing(false);
    }
  }

  // Pill appearance
  let Icon = Check;
  let tone = "text-muted-foreground";
  let label = "Synced";
  if (!online) {
    Icon = CloudOff;
    tone = "text-amber-600 dark:text-amber-400";
    label = "Offline";
  } else if (syncing) {
    Icon = RefreshCw;
    tone = "text-muted-foreground";
    label = "Syncing";
  } else if ((failed ?? 0) > 0) {
    Icon = AlertTriangle;
    tone = "text-destructive";
    label = `${failed} failed`;
  } else if ((pending ?? 0) > 0) {
    Icon = RefreshCw;
    tone = "text-amber-600 dark:text-amber-400";
    label = `${pending}`;
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Sync status"
        className={`flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-medium ${tone}`}
      >
        <Icon
          className={`size-3.5 ${syncing ? "animate-spin" : ""}`}
          aria-hidden
        />
        {label !== "Synced" ? <span>{label}</span> : null}
      </button>

      {open ? (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="absolute right-0 z-20 mt-2 w-64 space-y-2 rounded-xl border bg-popover p-3 text-sm shadow-lg">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Connection</span>
              <span className={online ? "text-green-600 dark:text-green-400" : "text-amber-600 dark:text-amber-400"}>
                {online ? "Online" : "Offline"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Pending changes</span>
              <span>{pending ?? 0}</span>
            </div>
            {(failed ?? 0) > 0 ? (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Failed</span>
                <span className="text-destructive">{failed}</span>
              </div>
            ) : null}
            {conflicts > 0 ? (
              <p className="rounded-lg bg-amber-500/10 px-2 py-1.5 text-xs text-amber-700 dark:text-amber-400">
                {conflicts} offline change{conflicts === 1 ? "" : "s"} were
                superseded by newer edits (kept in the sync log).
              </p>
            ) : null}
            {lastSync ? (
              <p className="text-xs text-muted-foreground">
                Last synced {new Date(lastSync).toLocaleString()}
              </p>
            ) : null}
            <button
              type="button"
              onClick={syncNow}
              disabled={!online || syncing}
              className="w-full rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              {syncing ? "Syncing…" : "Sync now"}
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
