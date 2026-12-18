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
- Deploy with **Verify JWT ON**, and keep the handler's own
  `auth.getUser()` check: Verify JWT alone also accepts the public
  anon key (itself a valid JWT), so without the user check anyone
  copying that key from the bundle could spend the Gemini quota.
  Demo (guest) mode has no session and is rejected; the client
  explains this with a login path instead of calling the proxy.
- `VITE_GEMINI_API_KEY` is no longer used; do not re-add it to
  GitHub Secrets or the deploy workflow.

## Owner setup (one time)
1. Supabase dashboard > Edge Functions > deploy `gemini-proxy`
   (Verify JWT ON).
2. Edge Functions > Secrets: add `GEMINI_API_KEY` with a fresh key
   from Google AI Studio. Never paste the key in chat or code.
3. Redeploy the site, then test AI timeline generation.
