/* ==========================================================================
   POST /api/save-match — Persist HKJC Odds Override or Manual v3.8 JSON
   Body:
     - { action: "hkjc", fixtureId, hkjcOdds }
     - { action: "json", fixtureId?, analysisJson, hkjcOdds? }
   ========================================================================== */
import { sendJson, requirePrivateAccess, readJsonBody } from "./_lib/auth.js";
import { isSupabaseConfigured, sbSelect, sbUpsert } from "./_lib/supabase.js";
import { computeAnalysisSummary } from "./_lib/engine.js";
import { getTodayHktStr } from "./_lib/leagues.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { ok: false, error: "METHOD_NOT_ALLOWED", message: "請使用 POST 方法。" });
  }
  if (!requirePrivateAccess(req, res)) return;

  if (!isSupabaseConfigured()) {
    return sendJson(res, 503, { ok: false, error: "SUPABASE_NOT_CONFIGURED", message: "尚未設定 Supabase 雲端連線。" });
  }

  try {
    const body = await readJsonBody(req);
    const action = body.action || "hkjc";
    const nowIso = new Date().toISOString();

    if (action === "hkjc") {
      const fixtureId = String(body.fixtureId || "").trim();
      const hkjcOdds = body.hkjcOdds && typeof body.hkjcOdds === "object" ? body.hkjcOdds : null;
      if (!fixtureId || !hkjcOdds) {
        return sendJson(res, 400, { ok: false, error: "INVALID_PARAMS", message: "缺少 fixtureId 或 hkjcOdds。" });
      }

      const existingRows = (await sbSelect("match_analyses", `fixture_id=eq.${encodeURIComponent(fixtureId)}&limit=1`)) || [];
      const existing = existingRows[0];
      if (!existing) {
        return sendJson(res, 404, { ok: false, error: "NO_ANALYSIS_YET", message: "此場尚未有分析快取，請先跑 AI 分析或貼上 JSON。" });
      }

      const updatedJson = { ...(existing.analysis_json || {}), hkjcOdds };
      const summary = computeAnalysisSummary(updatedJson, hkjcOdds);
      const record = {
        fixture_id: fixtureId,
        analysis_json: updatedJson,
        hkjc_odds: hkjcOdds,
        predicted_score: summary.predicted_score,
        confidence_score: summary.confidence_score,
        verdict_headline: summary.verdict_headline,
        model_used: existing.model_used || "gemini-2.5-flash",
        analyzed_at: existing.analyzed_at || nowIso
      };
      await sbUpsert("match_analyses", record, "fixture_id");

      return sendJson(res, 200, {
        ok: true,
        fixtureId,
        hkjcOdds,
        summary
      });
    }

    if (action === "json") {
      const analysisJson = body.analysisJson;
      if (!analysisJson || typeof analysisJson !== "object" || !analysisJson.homeTeam || !analysisJson.awayTeam) {
        return sendJson(res, 400, { ok: false, error: "INVALID_JSON", message: "JSON 必須包含 homeTeam 與 awayTeam。" });
      }

      let fixtureId = String(body.fixtureId || "").trim();
      const hkjcOdds = body.hkjcOdds || analysisJson.hkjcOdds || null;

      // If no fixtureId was bound, create/upsert a manual fixture entry so it shows in the daily lobby!
      if (!fixtureId) {
        const dt = analysisJson.matchDate || getTodayHktStr();
        const slug = `${dt}_${analysisJson.homeTeam}_${analysisJson.awayTeam}`.replace(/\s+/g, "").slice(0, 48);
        fixtureId = `manual_${slug}`;
        await sbUpsert("fixtures", {
          id: fixtureId,
          source: "manual",
          match_date: dt,
          kickoff_utc: `${dt}T12:00:00Z`,
          league_code: "CUSTOM",
          league_name: analysisJson.league || "手動匯入賽事",
          matchday: "手動匯入",
          home_team: analysisJson.homeTeam,
          away_team: analysisJson.awayTeam,
          home_en: analysisJson.homeEnglishName || analysisJson.homeTeam,
          away_en: analysisJson.awayEnglishName || analysisJson.awayTeam,
          status: "SCHEDULED",
          basic_meta: { manual: true },
          updated_at: nowIso
        }, "id");
      }

      const mergedJson = hkjcOdds ? { ...analysisJson, hkjcOdds } : analysisJson;
      const summary = computeAnalysisSummary(mergedJson, hkjcOdds);
      await sbUpsert("match_analyses", {
        fixture_id: fixtureId,
        analysis_json: mergedJson,
        hkjc_odds: hkjcOdds,
        predicted_score: summary.predicted_score,
        confidence_score: summary.confidence_score,
        verdict_headline: summary.verdict_headline,
        model_used: "manual-json",
        analyzed_at: nowIso
      }, "fixture_id");

      return sendJson(res, 200, {
        ok: true,
        fixtureId,
        summary
      });
    }

    return sendJson(res, 400, { ok: false, error: "UNKNOWN_ACTION", message: "不支援的操作類型。" });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: "SAVE_FAILED",
      message: err.message || "儲存資料失敗"
    });
  }
}
