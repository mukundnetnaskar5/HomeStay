"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FillResult } from "@/lib/ai/form-fill";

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
  "h-10 rounded-lg border bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const LANGS = [
  { code: "mr-IN", label: "मराठी" },
  { code: "hi-IN", label: "हिंदी" },
  { code: "en-IN", label: "English" },
];

/**
 * Voice control that dictates a full sentence and sends it to an AI `fill`
 * action which returns structured fields to populate the whole form.
 */
export function VoiceFormFill<T>({
  fill,
  onFill,
  hint,
}: {
  fill: (text: string) => Promise<FillResult<T>>;
  onFill: (data: T) => void;
  hint?: string;
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [heard, setHeard] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState("mr-IN");
  const heardRef = useRef("");
  const committedRef = useRef("");
  const shouldListenRef = useRef(false);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const w = window as SpeechWindow;
    setSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      shouldListenRef.current = false;
      recogRef.current?.stop();
    };
  }, []);

  async function runFill(text: string) {
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fill(text);
      if (res.ok) onFill(res.data);
      else setError(res.error);
    } catch {
      setError("Could not reach the AI. Fill the form manually.");
    } finally {
      setBusy(false);
    }
  }

  function begin() {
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
      heardRef.current = `${committedRef.current} ${finalText}`
        .replace(/\s+/g, " ")
        .trim();
      setHeard(`${heardRef.current} ${interimText}`.trim());
    };
    recog.onerror = (ev) => {
      if (ev.error === "no-speech" || ev.error === "aborted") return;
      shouldListenRef.current = false;
      setListening(false);
    };
    recog.onend = () => {
      committedRef.current = heardRef.current;
      if (shouldListenRef.current) {
        try {
          recog.start();
        } catch {
          begin();
        }
        return;
      }
      setListening(false);
      if (heardRef.current) void runFill(heardRef.current);
    };

    recogRef.current = recog;
    recog.start();
  }

  function start() {
    setHeard("");
    heardRef.current = "";
    committedRef.current = "";
    setError(null);
    shouldListenRef.current = true;
    setListening(true);
    begin();
  }

  function stop() {
    shouldListenRef.current = false;
    recogRef.current?.stop();
  }

  if (!supported) return null;

  return (
    <div className="space-y-1 rounded-lg border bg-primary/5 p-2">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 shrink-0 text-primary" aria-hidden />
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value)}
          disabled={listening || busy}
          className={`${selectClass} w-24`}
          aria-label="Voice language"
        >
          {LANGS.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant={listening ? "destructive" : "secondary"}
          size="sm"
          onClick={listening ? stop : start}
          disabled={busy}
          className="flex-1"
        >
          {busy ? (
            "Filling…"
          ) : listening ? (
            <>
              <Square className="size-4" aria-hidden /> Stop
            </>
          ) : (
            <>
              <Mic className="size-4" aria-hidden /> Fill by voice
            </>
          )}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="px-1 text-xs text-destructive">
          {error}
        </p>
      ) : heard ? (
        <p className="px-1 text-xs text-muted-foreground">“{heard}”</p>
      ) : (
        <p className="px-1 text-xs text-muted-foreground">
          {hint ?? "Speak the full entry; I'll fill the form."}
        </p>
      )}
    </div>
  );
}
