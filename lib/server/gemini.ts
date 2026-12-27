import "server-only";
import { createHash } from "node:crypto";
import { dayKey } from "../core/time";
import { one, q } from "./db";

export type Turn = { role: "user" | "model"; text: string };
const MODELS = (process.env.GEMINI_MODELS || "gemini-3.1-flash-lite,gemini-flash-lite-latest,gemini-3.5-flash-lite").split(",").map((s) => s.trim()).filter(Boolean);
const DAILY = Number(process.env.AI_DAILY_LIMIT || 600);

/**
 * Memanggil Gemini dari server. Mengembalikan null bila AI tidak tersedia (tanpa kunci, kuota habis,
 * atau gangguan), sehingga pemanggil selalu punya jalan cadangan tanpa AI.
 */
export async function askGemini(o: { system: string; turns: Turn[]; json?: Record<string, unknown>; maxTokens?: number; cache?: boolean }): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const hash = createHash("sha256").update(JSON.stringify([o.system, o.turns])).digest("hex");
  if (o.cache) {
    const hit = await one<{ value: string }>("select value from ai_cache where key=$1 and created_at > now() - interval '7 days'", [hash]);
    if (hit) return hit.value;
  }
  const [used] = await q<{ hits: number }>(
    "insert into rate_limits (key, hits, reset_at) values ($1, 1, now() + interval '1 day') on conflict (key) do update set hits = rate_limits.hits + 1 returning hits",
    [`ai:${dayKey(Date.now())}`],
  );
  if (used.hits > DAILY) return null;

  for (const model of MODELS) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        signal: AbortSignal.timeout(14_000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: o.system }] },
          contents: o.turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: o.maxTokens ?? 600,
            thinkingConfig: { thinkingLevel: "minimal" },
            ...(o.json ? { responseMimeType: "application/json", responseSchema: o.json } : {}),
          },
        }),
      });
      if (!res.ok) {
        console.warn(`[miette] AI ${model}: HTTP ${res.status}`);
        continue;
      }
      const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
      const text = data.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("").trim();
      if (!text) continue;
      if (o.cache) await q("insert into ai_cache (key, value) values ($1,$2) on conflict (key) do update set value=excluded.value, created_at=now()", [hash, text]);
      return text;
    } catch (e) {
      console.warn(`[miette] AI ${model}:`, e instanceof Error ? e.message : e);
    }
  }
  return null;
}
