"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Check, Mic, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ParseResponse } from "@/lib/ai/proposal";
import { saveEntries } from "@/lib/offline/writer";

type Item = { id: string; name: string };
type BookingOption = { id: string; label: string };

type Row = {
  key: string;
  rawText: string;
  value: string;
  quantity: number;
};

// Minimal Web Speech API typings (not in the default DOM lib).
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
  "h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const LANGS = [
  { code: "mr-IN", label: "मराठी" },
  { code: "hi-IN", label: "हिंदी" },
  { code: "en-IN", label: "English" },
];

export function VoiceStudio({
  today,
  bookings,
  menuItems,
  services,
}: {
  today: string;
  bookings: BookingOption[];
  menuItems: Item[];
  services: Item[];
}) {
  const [bookingId, setBookingId] = useState(bookings[0]?.id ?? "");
  const [date, setDate] = useState(today);
  const [lang, setLang] = useState("mr-IN");

  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [interim, setInterim] = useState("");
  const heardRef = useRef("");
  const committedRef = useRef("");
  const shouldListenRef = useRef(false);

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<{ name: string; quantity: number }[] | null>(
    null
  );
  const [saving, startSave] = useTransition();
  const recogRef = useRef<SpeechRecognitionLike | null>(null);

  const nameById = (value: string): string => {
    const [kind, id] = value.split(":");
    const list = kind === "menu" ? menuItems : services;
    return list.find((i) => i.id === id)?.name ?? "";
  };

  useEffect(() => {
    const w = window as SpeechWindow;
    setSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      shouldListenRef.current = false;
      recogRef.current?.stop();
    };
  }, []);

  async function runParse(text: string) {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    setAdded(null);
    setRows([]);
    try {
      const res = await fetch("/api/ai/parse-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, date }),
      });
      const data: ParseResponse = await res.json();
      if (!data.ok) {
        setError(data.error);
        return;
      }
      setDate(data.entryDate);
      if (data.items.length === 0) {
        setError("I didn't catch any items. Try again.");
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
        }))
      );
    } catch {
      setError("Could not reach the AI. Please try again.");
    } finally {
      setLoading(false);
    }
  }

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
      const full = `${committedRef.current} ${finalText}`.trim();
      heardRef.current = full;
      setHeard(full);
      setInterim(interimText);
    };
    recog.onerror = (ev) => {
      // Ignore benign events so a brief pause doesn't end the session.
      if (ev.error === "no-speech" || ev.error === "aborted") return;
      setError(
        ev.error === "not-allowed"
          ? "Microphone permission denied."
          : "Couldn't hear that. Please try again."
      );
      shouldListenRef.current = false;
      setListening(false);
    };
    recog.onend = () => {
      if (shouldListenRef.current) {
        // The browser stopped on a pause/timeout but the user hasn't tapped
        // Stop — commit what we have and keep listening.
        committedRef.current = heardRef.current;
        try {
          recog.start();
        } catch {
          beginRecognition();
        }
        return;
      }
      setListening(false);
      setInterim("");
      if (heardRef.current) void runParse(heardRef.current);
    };

    recogRef.current = recog;
    recog.start();
  }

  function startListening() {
    setHeard("");
    setInterim("");
    heardRef.current = "";
    committedRef.current = "";
    setError(null);
    setAdded(null);
    setRows([]);
    shouldListenRef.current = true;
    setListening(true);
    beginRecognition();
  }

  function stopListening() {
    shouldListenRef.current = false;
    recogRef.current?.stop();
  }

  function confirm() {
    if (!bookingId) {
      setError("Select which booking these are for.");
      return;
    }
    const items = rows
      .filter((r) => r.value)
      .map((r) => {
        const [kind, refId] = r.value.split(":") as ["menu" | "service", string];
        return { kind, refId, quantity: r.quantity };
      });
    if (items.length === 0) {
      setError("Choose an item for at least one row.");
      return;
    }
    const summary = rows
      .filter((r) => r.value)
      .map((r) => ({ name: nameById(r.value), quantity: r.quantity }));

    setError(null);
    startSave(async () => {
      const res = await saveEntries({
        bookingId,
        entryDate: date,
        source: "voice",
        items,
      });
      if (res.ok) {
        setRows([]);
        setHeard("");
        heardRef.current = "";
        setAdded(summary);
      } else {
        setError(res.error ?? "Could not save.");
      }
    });
  }

  if (bookings.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        No active bookings. Create a booking first, then use voice entry.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Target booking */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="voice-booking" className="text-sm font-medium">
          For booking
        </label>
        <select
          id="voice-booking"
          value={bookingId}
          onChange={(e) => setBookingId(e.target.value)}
          className={selectClass}
        >
          {bookings.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="voice-lang" className="text-sm font-medium">
            Language
          </label>
          <select
            id="voice-lang"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            disabled={listening}
            className={selectClass}
          >
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="voice-date" className="text-sm font-medium">
            Date
          </label>
          <Input
            id="voice-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>

      {/* The mic */}
      <div className="flex flex-col items-center gap-4 rounded-2xl border bg-gradient-to-b from-primary/5 to-transparent py-8">
        <div className="relative flex size-28 items-center justify-center">
          {listening ? (
            <>
              <span className="absolute size-24 rounded-full bg-primary/30 voice-ripple" />
              <span className="absolute size-24 rounded-full bg-primary/20 voice-ripple-delay" />
            </>
          ) : null}
          {supported ? (
            <button
              type="button"
              onClick={listening ? stopListening : startListening}
              aria-label={listening ? "Stop listening" : "Start speaking"}
              className={`relative z-10 flex size-24 items-center justify-center rounded-full text-primary-foreground shadow-lg transition-colors ${
                listening ? "bg-destructive voice-breathe" : "bg-primary"
              }`}
            >
              {listening ? (
                <Square className="size-8" aria-hidden />
              ) : (
                <Mic className="size-9" aria-hidden />
              )}
            </button>
          ) : (
            <div className="flex size-24 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Mic className="size-9" aria-hidden />
            </div>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {!supported
            ? "Voice isn't supported in this browser."
            : listening
              ? "Listening… tap to stop"
              : loading
                ? "Reading what you said…"
                : "Tap the mic and speak"}
        </p>

        {(heard || interim) && (
          <p className="max-w-xs px-4 text-center text-sm">
            <span>{heard}</span>{" "}
            <span className="text-muted-foreground">{interim}</span>
          </p>
        )}
      </div>

      {!supported ? (
        <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
          Use Chrome or Edge for voice, or add entries by typing on the
          booking page.
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-center text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {/* Success summary */}
      {added ? (
        <div className="space-y-3 rounded-xl border border-green-600/30 bg-green-600/10 p-4">
          <p className="flex items-center gap-2 font-medium text-green-700 dark:text-green-400">
            <Check className="size-5" aria-hidden />
            Added to the booking
          </p>
          <ul className="space-y-1 text-sm">
            {added.map((a, i) => (
              <li key={i} className="flex justify-between">
                <span>{a.name}</span>
                <span className="text-muted-foreground">×{a.quantity}</span>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setAdded(null)}
            >
              Add more
            </Button>
            <Button render={<Link href={`/bookings/${bookingId}`} />} className="flex-1">
              View booking
            </Button>
          </div>
        </div>
      ) : null}

      {/* Review rows */}
      {rows.length > 0 ? (
        <div className="space-y-2 rounded-xl border bg-card p-3">
          <p className="text-sm font-medium">Review &amp; confirm</p>
          <p className="text-xs text-muted-foreground">
            Pick an item for anything not recognised, then confirm.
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
                  className={`${selectClass} h-10 ${
                    row.value ? "" : "border-amber-500"
                  }`}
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
              onClick={() => setRows([])}
            >
              Clear
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
