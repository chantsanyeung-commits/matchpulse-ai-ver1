/* ==========================================================================
   GET /api/fixtures?date=YYYY-MM-DD&league=ALL
   Returns daily fixtures joined with cached AI analysis summaries + 8-day counts
   ========================================================================== */
import { sendJson, requirePrivateAccess } from "./_lib/auth.js";
import { isSupabaseConfigured, sbSelect } from "./_lib/supabase.js";
import { buildLeagueFilterQuery, getTodayHktStr, shiftDateStr } from "./_lib/leagues.js";

export default async function handler(req, res) {
  if (!requirePrivateAccess(req, res)) return;

  if (!isSupabaseConfigured()) {
    return sendJson(res, 200, {
      ok: true,
      mode: "unconfigured",
      date: getTodayHktStr(),
      fixtures: [],
      dateCounts: {}
    });
  }

  try {
    const urlObj = new URL(req.url, "http://localhost");
    const todayHkt = getTodayHktStr();
    const targetDate = urlObj.searchParams.get("date") || todayHkt;
    const league = (urlObj.searchParams.get("league") || "ALL").toUpperCase();
    const tier = (urlObj.searchParams.get("tier") || "ALL").toUpperCase();

    // 1. Fetch fixtures for target date (supports ALL, single league, or Tier group)
    const qs = `match_date=eq.${encodeURIComponent(targetDate)}${buildLeagueFilterQuery(league, tier)}&order=kickoff_utc.asc&limit=250`;
    const fixtures = (await sbSelect("fixtures", qs)) || [];

    // 2. Fetch analysis cache summaries for these fixture IDs in safe 40-item chunks
    const analysisMap = new Map();
    if (fixtures.length > 0) {
      for (let i = 0; i < fixtures.length; i += 40) {
        try {
          const chunk = fixtures.slice(i, i + 40);
          const idList = chunk
            .map((f) => `%22${encodeURIComponent(String(f.id).replace(/"/g, ""))}%22`)
            .join(",");
          const aQs = `fixture_id=in.(${idList})&select=fixture_id,predicted_score,confidence_score,verdict_headline,model_used,analyzed_at,hkjc_odds`;
          const analyses = (await sbSelect("match_analyses", aQs)) || [];
          for (const a of analyses) analysisMap.set(a.fixture_id, a);
        } catch {
          // Never block fixture list rendering if secondary cache lookup fails
        }
      }
    }

    // 3. Fetch lightweight date counts for [today-1 .. today+6]
    const winStart = shiftDateStr(todayHkt, -1);
    const winEnd = shiftDateStr(todayHkt, 6);
    const rangeRows = (await sbSelect(
      "fixtures",
      `match_date=gte.${winStart}&match_date=lte.${winEnd}&select=match_date`
    )) || [];
    const dateCounts = {};
    for (const r of rangeRows) {
      dateCounts[r.match_date] = (dateCounts[r.match_date] || 0) + 1;
    }

    const enriched = fixtures.map((f) => {
      const a = analysisMap.get(f.id) || null;
      return {
        ...f,
        analyzed: Boolean(a),
        analysisSummary: a
          ? {
              predictedScore: a.predicted_score || "",
              confidenceScore: a.confidence_score ?? null,
              verdictHeadline: a.verdict_headline || "",
              modelUsed: a.model_used || "",
              analyzedAt: a.analyzed_at || "",
              hasHkjcOdds: Boolean(a.hkjc_odds)
            }
          : null
      };
    });

    sendJson(res, 200, {
      ok: true,
      mode: "cloud",
      date: targetDate,
      todayHkt,
      dateCounts,
      fixtures: enriched
    });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: "FIXTURES_QUERY_FAILED",
      message: err.message || "讀取賽程失敗"
    });
  }
}
