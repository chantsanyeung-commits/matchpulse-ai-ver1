/* ==========================================================================
   POST /api/save-match — Persist HKJC Odds Override or Manual v3.8 JSON
   Body:
     - { action: "hkjc", fixtureId, hkjcOdds }
     - { action: "json", fixtureId?, analysisJson, hkjcOdds? }
   ========================================================================== */
import { sendJson, requirePrivateAccess, readJsonBody } from "./_lib/auth.js";
import { isSupabaseConfigured, sbSelect, sbUpsert } from "./_lib/supabase.js";
import { computeAnalysisSummary } from "./_lib/engine.js";
import { getTodayHktStr, shiftDateStr } from "./_lib/leagues.js";

function hasValidHkjc(o) {
  if (!o || typeof o !== "object") return false;
  const priceKeys = ["ahHome", "ahAway", "ouOver", "ouUnder", "htAhHome", "htAhAway", "htOuOver", "htOuUnder"];
  return priceKeys.some((k) => o[k] != null && o[k] !== "" && Number.isFinite(Number(o[k])) && Number(o[k]) > 1);
}

function normTeam(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/\(.*?\)|（.*?）/g, "")
    .replace(/[\s\-_.'’·,\/]+/g, "")
    .replace(/^(fc|afc|cf|sc|ac|as|ss|rc|rcd|ud|cd|ca|sd|sv|vfl|vfb|tsg|rb|fk|sk|bk|if|ik|nk|gnk|paok|aek)/i, "")
    .replace(/(fc|afc|cf|sc|ac)$/i, "")
    .trim();
}

function teamMatches(candA, candB) {
  const a = normTeam(candA);
  const b = normTeam(candB);
  if (!a || !b) return false;
  if (a === b) return true;
  return a.length >= 2 && b.length >= 2 && (a.includes(b) || b.includes(a));
}

function fixtureMatchesJson(fix, json) {
  if (!fix || !json) return false;
  const hJson = [json.homeTeam, json.homeEnglishName].filter(Boolean);
  const aJson = [json.awayTeam, json.awayEnglishName].filter(Boolean);
  const hFix = [fix.home_team, fix.home_en].filter(Boolean);
  const aFix = [fix.away_team, fix.away_en].filter(Boolean);
  const homeOk = hJson.some((x) => hFix.some((y) => teamMatches(x, y)));
  const awayOk = aJson.some((x) => aFix.some((y) => teamMatches(x, y)));
  return homeOk && awayOk;
}

async function findMatchingFixturesInDb(analysisJson, targetDate) {
  const dt = /^\d{4}-\d{2}-\d{2}$/.test(String(targetDate || "")) ? String(targetDate) : getTodayHktStr();
  const winStart = shiftDateStr(dt, -1);
  const winEnd = shiftDateStr(dt, 1);
  const candidates = (await sbSelect("fixtures", `match_date=gte.${winStart}&match_date=lte.${winEnd}&limit=300`)) || [];
  const matched = candidates.filter((f) => fixtureMatchesJson(f, analysisJson));
  matched.sort((a, b) => {
    const aManual = a.source === "manual" ? 1 : 0;
    const bManual = b.source === "manual" ? 1 : 0;
    if (aManual !== bManual) return aManual - bManual;
    const aExact = a.match_date === dt ? 0 : 1;
    const bExact = b.match_date === dt ? 0 : 1;
    return aExact - bExact;
  });
  return matched;
}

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
      let resolvedFixture = null;
      const dt = /^\d{4}-\d{2}-\d{2}$/.test(String(analysisJson.matchDate || ""))
        ? String(analysisJson.matchDate)
        : getTodayHktStr();

      // Only persist real HKJC odds (never poison hkjc_odds with empty shell or fallback externalOdds)
      const incomingHkjc = hasValidHkjc(body.hkjcOdds)
        ? body.hkjcOdds
        : (hasValidHkjc(analysisJson.hkjcOdds) ? analysisJson.hkjcOdds : null);

      // Verify bound fixtureId actually belongs to this match; otherwise re-resolve cleanly
      if (fixtureId) {
        const boundRows = (await sbSelect("fixtures", `id=eq.${encodeURIComponent(fixtureId)}&limit=1`)) || [];
        const boundFix = boundRows[0] || null;
        if (boundFix && fixtureMatchesJson(boundFix, analysisJson)) {
          resolvedFixture = boundFix;
        } else {
          fixtureId = "";
        }
      }

      // Search existing official/manual fixtures around match_date to overwrite the exact Lobby fixture
      const matchedInDb = await findMatchingFixturesInDb(analysisJson, dt);
      if (matchedInDb.length > 0 && (!fixtureId || (resolvedFixture && resolvedFixture.source === "manual" && matchedInDb[0].source !== "manual"))) {
        resolvedFixture = matchedInDb[0];
        fixtureId = resolvedFixture.id;
      }

      // Only create a manual fixture row if no official/existing fixture matched
      if (!fixtureId) {
        const slug = `${dt}_${analysisJson.homeTeam}_${analysisJson.awayTeam}`.replace(/\s+/g, "").slice(0, 48);
        fixtureId = `manual_${slug}`;
        const manualRow = {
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
        };
        await sbUpsert("fixtures", manualRow, "id");
        resolvedFixture = manualRow;
      }

      const mergedJson = { ...analysisJson, hkjcOdds: incomingHkjc };
      const summary = computeAnalysisSummary(mergedJson, incomingHkjc);
      const buildAnalysisRow = (fid) => ({
        fixture_id: fid,
        analysis_json: mergedJson,
        hkjc_odds: incomingHkjc,
        predicted_score: summary.predicted_score,
        confidence_score: summary.confidence_score,
        verdict_headline: summary.verdict_headline,
        model_used: "manual-json",
        analyzed_at: nowIso
      });

      // Upsert primary fixture + every matching duplicate fixture row (official or manual) so no stale copy remains
      const targetIds = new Set([fixtureId]);
      for (const dup of matchedInDb) {
        if (dup.id) targetIds.add(dup.id);
      }
      await sbUpsert("match_analyses", Array.from(targetIds).map(buildAnalysisRow), "fixture_id");

      return sendJson(res, 200, {
        ok: true,
        fixtureId,
        fixture: resolvedFixture,
        analyzedAt: nowIso,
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
