/* ==========================================================================
   GET /api/analysis?fixtureId=...
   Returns fixture metadata + cached v3.8 analysis_json & saved hkjc_odds
   ========================================================================== */
import { sendJson, requirePrivateAccess } from "./_lib/auth.js";
import { isSupabaseConfigured, sbSelect } from "./_lib/supabase.js";

export default async function handler(req, res) {
  if (!requirePrivateAccess(req, res)) return;

  if (!isSupabaseConfigured()) {
    return sendJson(res, 503, {
      ok: false,
      error: "SUPABASE_NOT_CONFIGURED",
      message: "尚未設定 Supabase 雲端連線。"
    });
  }

  try {
    const urlObj = new URL(req.url, "http://localhost");
    const fixtureId = (urlObj.searchParams.get("fixtureId") || "").trim();
    if (!fixtureId) {
      return sendJson(res, 400, { ok: false, error: "MISSING_FIXTURE_ID", message: "缺少 fixtureId 參數。" });
    }

    const fixRows = (await sbSelect("fixtures", `id=eq.${encodeURIComponent(fixtureId)}&limit=1`)) || [];
    const fixture = fixRows[0] || null;
    if (!fixture) {
      return sendJson(res, 404, { ok: false, error: "FIXTURE_NOT_FOUND", message: "找不到該場球賽資料。" });
    }

    const anaRows = (await sbSelect("match_analyses", `fixture_id=eq.${encodeURIComponent(fixtureId)}&limit=1`)) || [];
    const analysisRow = anaRows[0] || null;

    if (!analysisRow) {
      return sendJson(res, 200, {
        ok: true,
        analyzed: false,
        fixture,
        analysis: null
      });
    }

    const hasValidHkjc = (o) => {
      if (!o || typeof o !== "object") return false;
      return ["ahHome", "ahAway", "ouOver", "ouUnder", "htAhHome", "htAhAway", "htOuOver", "htOuUnder"].some(
        (k) => o[k] != null && o[k] !== "" && Number.isFinite(Number(o[k])) && Number(o[k]) > 1
      );
    };
    const validHkjc = hasValidHkjc(analysisRow.hkjc_odds) ? analysisRow.hkjc_odds : null;

    // Merge saved user HKJC odds override cleanly into analysis_json only if valid
    const mergedJson = {
      ...(analysisRow.analysis_json || {}),
      ...(validHkjc ? { hkjcOdds: validHkjc } : {})
    };

    sendJson(res, 200, {
      ok: true,
      analyzed: true,
      fixture,
      analysis: {
        fixtureId: analysisRow.fixture_id,
        analysisJson: mergedJson,
        hkjcOdds: validHkjc,
        predictedScore: analysisRow.predicted_score || "",
        confidenceScore: analysisRow.confidence_score ?? null,
        verdictHeadline: analysisRow.verdict_headline || "",
        modelUsed: analysisRow.model_used || "",
        analyzedAt: analysisRow.analyzed_at || ""
      }
    });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: "ANALYSIS_FETCH_FAILED",
      message: err.message || "讀取賽事分析失敗"
    });
  }
}
