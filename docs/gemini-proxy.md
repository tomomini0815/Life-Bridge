# Gemini server proxy

The Gemini API key must never be embedded in the public web bundle:
Google scans the public web, detects exposed keys, and deletes them
automatically (mail: "public API key detected").

## Architecture
- Browser calls Supabase Edge Function `gemini-proxy`
  (`supabase/functions/gemini-proxy/index.ts`) via
  `supabase.functions.invoke`.
- The function attaches the key from the `GEMINI_API_KEY` secret and
  calls Gemini (`GEMINI_MODEL` secret, default
  `gemini-3.5-flash-lite`).
- Deploy with **Verify JWT ON** so only signed-in users can call it.
- `VITE_GEMINI_API_KEY` is no longer used; do not re-add it to
  GitHub Secrets or the deploy workflow.

## Owner setup (one time)
1. Supabase dashboard > Edge Functions > deploy `gemini-proxy`
   (Verify JWT ON).
2. Edge Functions > Secrets: add `GEMINI_API_KEY` with a fresh key
   from Google AI Studio. Never paste the key in chat or code.
3. Redeploy the site, then test AI timeline generation.
