/* ==========================================================================
   POST /api/live-odds — On-Demand Live External Odds Fetcher (Pinnacle / EU)
   Fetches exact real-time 1X2, Asian Handicap (spreads), and Asian O/U main
   line (totals: 2.0 / 2.25 / 2.5 / 2.75 / 3.0 / 3.25 / 3.5) for one match.
   ========================================================================== */
import { sendJson, requirePrivateAccess, readJsonBody } from "./_lib/auth.js";
import { isSupabaseConfigured, sbSelect, sbUpsert } from "./_lib/supabase.js";
import { resolveOddsKey, fetchLeagueLiveOdds, findMatchingOddsEvent, parseOddsApiEvent } from "./_lib/odds.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { ok: false, error: "METHOD_NOT_ALLOWED", message: "請使用 POST 方法。" });
  }
  if (!requirePrivateAccess(req, res)) return;

  const oddsKeyEnv = (process.env.ODDS_API_KEY || "").trim();
  if (!oddsKeyEnv) {
    return sendJson(res, 503, {
      ok: false,
      error: "ODDS_API_NOT_CONFIGURED",
      message: "尚未於 Vercel 設定 ODDS_API_KEY（可於 the-odds-api.com 申請免費每月 500 次額度，填入後即可一鍵拉取 Pinnacle 實時讓球＋大小球主線）。"
    });
  }

  try {
    const body = await readJsonBody(req);
    const fixtureId = String(body.fixtureId || "").trim();
    let leagueCode = String(body.leagueCode || "").trim();
    let leagueName = String(body.leagueName || "").trim();
    let homeTeam = String(body.homeTeam || "").trim();
    let awayTeam = String(body.awayTeam || "").trim();
    let homeEn = String(body.homeEn || "").trim();
    let awayEn = String(body.awayEn || "").trim();

    let fixtureRow = null;
    if (fixtureId && isSupabaseConfigured()) {
      const rows = (await sbSelect("fixtures", `id=eq.${encodeURIComponent(fixtureId)}&limit=1`)) || [];
      if (rows[0]) {
        fixtureRow = rows[0];
        leagueCode = leagueCode || fixtureRow.league_code || "";
        leagueName = leagueName || fixtureRow.league_name || "";
        homeTeam = homeTeam || fixtureRow.home_team || "";
        awayTeam = awayTeam || fixtureRow.away_team || "";
        homeEn = homeEn || fixtureRow.home_en || "";
        awayEn = awayEn || fixtureRow.away_en || "";
      }
    }

    const { league, oddsKey } = resolveOddsKey(leagueCode, leagueName);
    if (!oddsKey) {
      return sendJson(res, 404, {
        ok: false,
        error: "LEAGUE_UNSUPPORTED",
        message: `暫未支援聯賽「${leagueName || leagueCode || "未知"}」嘅 The Odds API 即時盤口代碼（可改由 Chatbox 瀏覽器查實盤或直接輸入馬會賠率）。`
      });
    }

    const resp = await fetchLeagueLiveOdds(oddsKey, oddsKeyEnv);
    if (!resp.ok) {
      return sendJson(res, 502, {
        ok: false,
        error: "ODDS_API_ERROR",
        message: `外圍賠率 API 暫時未能回應（${resp.message || "HTTP " + resp.status}）。`
      });
    }

    const matched = findMatchingOddsEvent(resp.events, homeEn || homeTeam, awayEn || awayTeam, homeTeam, awayTeam);
    if (!matched) {
      return sendJson(res, 404, {
        ok: false,
        error: "MATCH_NOT_FOUND_IN_ODDS",
        message: `喺 ${league ? league.shortName : oddsKey} 實時外圍盤口名單中暫未搵到「${homeTeam || homeEn} vs ${awayTeam || awayEn}」（可能已開波／完場或尚未開盤）。`,
        remainingRequests: resp.remainingRequests
      });
    }

    const parsed = parseOddsApiEvent(matched);
    if (!parsed || !parsed.odds) {
      return sendJson(res, 404, {
        ok: false,
        error: "NO_BOOKMAKER_PRICES",
        message: "已找到比賽但目前暫無可用外圍莊家賠率。",
        remainingRequests: resp.remainingRequests
      });
    }

    // Persist latest preOdds back onto fixture row in Supabase when available
    if (fixtureRow && isSupabaseConfigured()) {
      try {
        await sbUpsert("fixtures", {
          id: fixtureRow.id,
          basic_meta: { ...(fixtureRow.basic_meta || {}), preOdds: parsed.odds },
          updated_at: new Date().toISOString()
        }, "id");
      } catch {
        // Non-blocking cache update
      }
    }

    return sendJson(res, 200, {
      ok: true,
      leagueName: league ? league.name : leagueName,
      oddsKey,
      homeTeamEn: parsed.homeTeamEn,
      awayTeamEn: parsed.awayTeamEn,
      commenceTime: parsed.commenceTime,
      odds: parsed.odds,
      bookmakers: parsed.bookmakers,
      remainingRequests: resp.remainingRequests
    });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: "LIVE_ODDS_FAILED",
      message: err.message || "拉取實時外圍盤失敗。"
    });
  }
}
