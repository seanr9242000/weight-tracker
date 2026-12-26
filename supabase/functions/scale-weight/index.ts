// Takes a weight from Sean's iPhone Shortcut (VeSync -> Apple Health ->
// Shortcut -> here) and leaves it in weight_inbox for the app. Deployed
// without JWT verification because a Shortcut has no session: the
// x-scale-token header is the key, and only its SHA-256 is stored. The
// token and the readings are private, so nothing sent is ever logged.

import { createClient } from "npm:@supabase/supabase-js@2";
import "./parse.js";

const { parseScaleSample } = globalThis as unknown as {
  parseScaleSample: (body: unknown, now: number) =>
    | { ok: false; error: string }
    | { ok: true; sample: { measured_at: string; day: string; weight_lb: number; body_fat_pct: number | null; lean_mass_lb: number | null } };
};

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  // Pasting into the Shortcut can pick up a stray space or line break.
  const token = (req.headers.get("x-scale-token") ?? "").trim();
  if (!/^[0-9a-f]{48}$/.test(token)) return json({ error: "check the token" }, 401);

  const parsed = parseScaleSample(await req.json().catch(() => null), Date.now());
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const s = parsed.sample;
  const { data: linked, error } = await db.rpc("receive_scale_weight", {
    p_hash: await sha256Hex(token),
    p_measured_at: s.measured_at,
    p_day: s.day,
    p_weight: s.weight_lb,
    p_body_fat: s.body_fat_pct,
    p_lean: s.lean_mass_lb,
  });
  if (error) {
    console.error("receive_scale_weight", error.code);
    return json({ error: "try again" }, 500);
  }
  return linked ? json({ ok: true }) : json({ error: "check the token" }, 401);
});
