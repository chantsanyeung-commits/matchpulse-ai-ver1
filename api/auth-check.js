/* ==========================================================================
   GET /api/auth-check — Private Access Status & Environment Readiness
   ========================================================================== */
import { sendJson, isPinRequired, isPinValid } from "./_lib/auth.js";
import { isSupabaseConfigured } from "./_lib/supabase.js";

export default async function handler(req, res) {
  const supabaseOk = isSupabaseConfigured();
  const geminiOk = Boolean((process.env.GEMINI_API_KEY || "").trim());
  const footballDataOk = Boolean((process.env.FOOTBALL_DATA_API_KEY || "").trim());
  const oddsApiOk = Boolean((process.env.ODDS_API_KEY || "").trim());
  const pinRequired = isPinRequired();
  const authenticated = isPinValid(req);

  sendJson(res, 200, {
    ok: true,
    cloudReady: supabaseOk,
    pinRequired,
    authenticated,
    configured: {
      supabase: supabaseOk,
      gemini: geminiOk,
      footballData: footballDataOk,
      oddsApi: oddsApiOk
    }
  });
}
