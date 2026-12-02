"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Mic, Sparkles, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ParseResponse } from "@/lib/ai/proposal";
import type { WriteResult } from "@/lib/offline/writer";

type ConfirmArgs = {
  items: { kind: "menu" | "service"; refId: string; quantity: number }[];
  entryDate: string;
  source: "text" | "voice";
};

type Item = { id: string; name: string };

type Row = {
  key: string;
  rawText: string;
  value: string; // "menu:<id>" | "service:<id>" | ""
  quantity: number;
  unitPrice: number | null;
};

// Minimal typings for the Web Speech API (not in the default DOM lib).
type SpeechAlt = { transcript: string };
type SpeechResult = { isFinal: boolean } & ArrayLike<SpeechAlt>;
type SpeechResultList = { length: number } & ArrayLike<SpeechResult>;
type SpeechResultEvent = { resultIndex: number; results: SpeechResultList };
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
};
type SpeechWindow = typeof window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

const selectClass =
  "h-10 w-full rounded-lg border bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const LANGS = [
  { code: "mr-IN", label: "मराठी" },
  { code: "hi-IN", label: "हिंदी" },
  { code: "en-IN", label: "English" },
];

export function AiEntryPanel({
  defaultDate,
  menuItems,
  services,
  onConfirm,
}: {
  defaultDate: string;
  menuItems: Item[];
  services: Item[];
  onConfirm: (args: ConfirmArgs) => Promise<WriteResult>;
}) {
  const [text, setText] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [saving, startSave] = useTransition();

  // Voice
  const [lang, setLang] = useState("mr-IN");
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const usedVoiceRef = useRef(false);
  const committedRef = useRef("");
  const shouldListenRef = useRef(false);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const w = window as SpeechWindow;
    setVoiceSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      shouldListenRef.current = false;
      recogRef.current?.stop();
    };
  }, []);

  function beginRecognition() {
    const w = window as SpeechWindow;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const recog = new Ctor();
    recog.lang = lang;
    recog.interimResults = true;
    recog.maxAlternatives = 1;
    recog.continuous = true;

    recog.onresult = (e) => {
      let finalText = "";
      let interimText = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        const t = r[0]?.transcript ?? "";
        if (r.isFinal) finalText += `${t} `;
        else interimText += t;
      }
      usedVoiceRef.current = true;
      const full = `${committedRef.current} ${finalText} ${interimText}`
        .replace(/\s+/g, " ")
        .trim();
      // Stash the non-interim portion so a restart keeps it.
      recogRef.current &&
        ((recogRef.current as unknown as { _final?: string })._final =
          `${committedRef.current} ${finalText}`.replace(/\s+/g, " ").trim());
      setText(full);
    };
    recog.onerror = (ev) => {
      if (ev.error === "no-speech" || ev.error === "aborted") return;
      setError(
        ev.error === "not-allowed"
          ? "Microphone permission denied. You can type instead."
          : "Couldn't hear that. Try again or type instead."
      );
      shouldListenRef.current = false;
      setListening(false);
    };
    recog.onend = () => {
      const committed =
        (recogRef.current as unknown as { _final?: string })?._final ??
        committedRef.current;
      committedRef.current = committed;
      if (shouldListenRef.current) {
        try {
          recog.start();
        } catch {
          beginRecognition();
        }
        return;
      }
      setListening(false);
    };

    recogRef.current = recog;
    recog.start();
  }

  function startListening() {
    committedRef.current = text.trim();
    shouldListenRef.current = true;
    setError(null);
    setListening(true);
    beginRecognition();
  }

  function stopListening() {
    shouldListenRef.current = false;
    recogRef.current?.stop();
  }

  async function parse() {
    setLoading(true);
    setError(null);
    setDone(null);
    setRows([]);
    try {
      const res = await fetch("/api/ai/parse-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, date }),
      });
      const data: ParseResponse = await res.json();
      if (!data.ok) {
        setError(data.error || "Could not parse. Add items manually below.");
        return;
      }
      setDate(data.entryDate);
      if (data.items.length === 0) {
        setError("Couldn't find any items. Try rephrasing, or add manually.");
        return;
      }
      setRows(
        data.items.map((it, i) => ({
          key: `${i}-${Date.now()}`,
          rawText: it.rawText,
          value:
            it.matched && it.kind && it.matchedId
              ? `${it.kind}:${it.matchedId}`
              : "",
          quantity: it.quantity,
          unitPrice: it.unitPrice,
        }))
      );
    } catch {
      setError("Could not reach the AI. You can add items manually below.");
    } finally {
      setLoading(false);
    }
  }

  function confirm() {
    const items = rows
      .filter((r) => r.value)
      .map((r) => {
        const [kind, refId] = r.value.split(":") as ["menu" | "service", string];
        return { kind, refId, quantity: r.quantity };
      });
    if (items.length === 0) {
      setError("Choose an item for at least one row, or cancel.");
      return;
    }
    setError(null);
    const source = usedVoiceRef.current ? "voice" : "text";
    const count = items.length;
    startSave(async () => {
      const res = await onConfirm({ items, entryDate: date, source });
      if (res.ok) {
        setRows([]);
        setText("");
        usedVoiceRef.current = false;
        setDone(
          res.offline
            ? `Saved ${count} offline — will sync when back online.`
            : `Added ${count} ${count === 1 ? "entry" : "entries"}.`
        );
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <div className="space-y-2 rounded-xl border bg-card p-3">
      <p className="flex items-center gap-1.5 text-sm font-medium">
        <Sparkles className="size-4 text-primary" aria-hidden />
        Quick add by voice or typing
      </p>
      <p className="text-xs text-muted-foreground">
        Speak or type in Marathi, Hindi or English — e.g. “room la 2 chai ani 1
        laundry”.
      </p>

      {voiceSupported ? (
        <div className="flex items-center gap-2">
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            className={`${selectClass} w-28`}
            aria-label="Voice language"
            disabled={listening}
          >
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
          {listening ? (
            <Button
              type="button"
              variant="destructive"
              onClick={stopListening}
              className="flex-1"
            >
              <Square className="size-4" aria-hidden />
              Stop
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              onClick={startListening}
              className="flex-1"
            >
              <Mic className="size-4" aria-hidden />
              Speak
            </Button>
          )}
        </div>
      ) : null}

      <Textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          usedVoiceRef.current = false;
        }}
        placeholder="What did the guest have?"
        rows={2}
      />
      <div className="flex gap-2">
        <Input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Entry date"
        />
        <Button type="button" onClick={parse} disabled={loading || !text.trim()}>
          {loading ? "Reading…" : "Read"}
        </Button>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {done ? (
        <p className="text-sm text-green-600 dark:text-green-400">{done}</p>
      ) : null}

      {rows.length > 0 ? (
        <div className="space-y-2 border-t pt-2">
          <p className="text-xs text-muted-foreground">
            Review and confirm. Pick an item for anything not recognised.
          </p>
          {rows.map((row) => (
            <div key={row.key} className="flex items-start gap-2">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="truncate text-xs text-muted-foreground">
                  heard: “{row.rawText}”
                </p>
                <select
                  value={row.value}
                  onChange={(e) =>
                    setRows((rs) =>
                      rs.map((r) =>
                        r.key === row.key ? { ...r, value: e.target.value } : r
                      )
                    )
                  }
                  className={`${selectClass} ${row.value ? "" : "border-amber-500"}`}
                >
                  <option value="">— choose item —</option>
                  {menuItems.length > 0 ? (
                    <optgroup label="Menu">
                      {menuItems.map((m) => (
                        <option key={m.id} value={`menu:${m.id}`}>
                          {m.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                  {services.length > 0 ? (
                    <optgroup label="Services">
                      {services.map((s) => (
                        <option key={s.id} value={`service:${s.id}`}>
                          {s.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                </select>
              </div>
              <Input
                type="number"
                min={1}
                step="1"
                value={row.quantity}
                onChange={(e) =>
                  setRows((rs) =>
                    rs.map((r) =>
                      r.key === row.key
                        ? { ...r, quantity: Number(e.target.value) || 1 }
                        : r
                    )
                  )
                }
                aria-label="Quantity"
                className="h-10 w-16"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Discard"
                onClick={() =>
                  setRows((rs) => rs.filter((r) => r.key !== row.key))
                }
              >
                <X className="size-4" aria-hidden />
              </Button>
            </div>
          ))}

          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              onClick={confirm}
              disabled={saving}
              className="flex-1"
            >
              {saving ? "Adding…" : "Confirm & add"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRows([]);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
