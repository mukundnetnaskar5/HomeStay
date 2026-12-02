/**
 * Server-only Groq client for parsing entry text into structured items.
 * Uses the OpenAI-compatible chat completions endpoint via fetch (no SDK).
 * Fails safe: any configuration, network, timeout, or format problem returns
 * a typed error so the UI can fall back to manual entry.
 */
import "server-only";
import { serverEnv } from "@/lib/env.server";
import { buildParsePrompt } from "./prompt";
import { validateParseOutput, type TenantItem, type ValidationResult } from "./schema";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-oss-20b";

export async function parseEntryText(
  text: string,
  items: TenantItem[],
  opts?: { today?: string; timeoutMs?: number }
): Promise<ValidationResult> {
  if (!serverEnv.GROQ_API_KEY) {
    return { ok: false, error: "AI is not configured." };
  }
  if (!text.trim()) {
    return { ok: false, error: "Nothing to parse." };
  }

  const { system, user } = buildParsePrompt({
    text,
    items,
    today: opts?.today,
  });

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    opts?.timeoutMs ?? 15000
  );

  try {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serverEnv.GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: serverEnv.GROQ_MODEL || DEFAULT_MODEL,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return { ok: false, error: `AI request failed (${res.status}).` };
    }

    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) {
      return { ok: false, error: "Empty AI response." };
    }

    const menuIds = new Set(
      items.filter((i) => i.kind === "menu").map((i) => i.id)
    );
    const serviceIds = new Set(
      items.filter((i) => i.kind === "service").map((i) => i.id)
    );
    return validateParseOutput(content, menuIds, serviceIds);
  } catch (e) {
    const aborted = e instanceof Error && e.name === "AbortError";
    return {
      ok: false,
      error: aborted ? "AI request timed out." : "AI request failed.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Generic Groq JSON call: sends system + user messages, requests a JSON object,
 * and returns the parsed (unvalidated) object. Callers validate with Zod.
 * Fails safe with a typed error.
 */
export async function groqJson(
  system: string,
  user: string,
  opts?: { timeoutMs?: number }
): Promise<{ ok: true; data: unknown } | { ok: false; error: string }> {
  if (!serverEnv.GROQ_API_KEY) {
    return { ok: false, error: "AI is not configured." };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), opts?.timeoutMs ?? 15000);

  try {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serverEnv.GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: serverEnv.GROQ_MODEL || DEFAULT_MODEL,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return { ok: false, error: `AI request failed (${res.status}).` };
    }
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) return { ok: false, error: "Empty AI response." };
    try {
      return { ok: true, data: JSON.parse(content) };
    } catch {
      return { ok: false, error: "AI returned invalid JSON." };
    }
  } catch (e) {
    const aborted = e instanceof Error && e.name === "AbortError";
    return {
      ok: false,
      error: aborted ? "AI request timed out." : "AI request failed.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
