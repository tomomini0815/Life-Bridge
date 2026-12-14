// Gemini proxy: keeps the API key server-side only.
//
// The key must never ship in the public web bundle: Google scans the
// public web for exposed keys and deletes them automatically
// ("public API key detected" mail). The browser therefore calls this
// function, which attaches the key from the GEMINI_API_KEY secret.
//
// Deploy with Verify JWT ON (the default) so only signed-in users can
// call it. Required secret: GEMINI_API_KEY. Optional: GEMINI_MODEL.

const ALLOWED_ORIGINS = [
  "https://lifebridgeapp.jp",
  "https://www.lifebridgeapp.jp",
  "http://localhost:8080",
  "http://localhost:5173",
];

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const MAX_BODY_BYTES = 200_000;
const MAX_OUTPUT_TOKENS = 8192;

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin)
      ? origin
      : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders(req) });
  }
  if (req.method !== "POST") {
    return json(req, 405, { error: "method_not_allowed" });
  }

  // Verify JWT is ON at deploy time, but double-check a bearer token
  // is present so a misconfigured deploy cannot become an open relay.
  const auth = req.headers.get("authorization") ?? "";
  if (!auth.toLowerCase().startsWith("bearer ")) {
    return json(req, 401, { error: "unauthorized" });
  }

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    return json(req, 500, { error: "server_not_configured" });
  }
  const model = Deno.env.get("GEMINI_MODEL") || DEFAULT_MODEL;

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return json(req, 413, { error: "request_too_large" });
  }
  let payload: {
    contents?: unknown;
    generationConfig?: Record<string, unknown>;
    safetySettings?: unknown;
  };
  try {
    payload = JSON.parse(raw);
  } catch {
    return json(req, 400, { error: "invalid_json" });
  }
  if (!Array.isArray(payload.contents) || payload.contents.length === 0) {
    return json(req, 400, { error: "contents_required" });
  }

  // Clamp generation settings so a client cannot run up unbounded cost.
  const cfg = { ...(payload.generationConfig ?? {}) };
  const requested = Number(cfg.maxOutputTokens);
  cfg.maxOutputTokens = Number.isFinite(requested) && requested > 0
    ? Math.min(requested, MAX_OUTPUT_TOKENS)
    : 2000;
  if (cfg.responseMimeType !== "application/json") {
    delete cfg.responseMimeType;
  }

  const upstream = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: payload.contents,
        generationConfig: cfg,
        ...(Array.isArray(payload.safetySettings)
          ? { safetySettings: payload.safetySettings }
          : {}),
      }),
    },
  );

  const data = await upstream.json().catch(() => null);
  if (!upstream.ok) {
    const message = data?.error?.message ?? "gemini_error";
    return json(req, upstream.status, { error: message });
  }

  const candidate = data?.candidates?.[0];
  const text = (candidate?.content?.parts ?? [])
    .map((p: { text?: string }) => p.text ?? "")
    .join("");
  return json(req, 200, {
    text,
    finishReason: candidate?.finishReason ?? null,
  });
});
