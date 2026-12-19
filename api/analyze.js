/* ==========================================================================
   POST /api/analyze — On-Demand Cached Gemini Search Grounding Analyzer
   maxDuration: 60s (configured in vercel.json)
   Body: { fixtureId, forceRefresh?: boolean, hkjcOdds?: object }
   ========================================================================== */
import { sendJson, requirePrivateAccess, readJsonBody } from "./_lib/auth.js";
import { isSupabaseConfigured, sbSelect, sbUpsert } from "./_lib/supabase.js";
import { computeAnalysisSummary } from "./_lib/engine.js";

const CACHE_TTL_MS = 6 * 3600 * 1000; // 6 hours fresh cache

function extractJsonObject(rawText) {
  let s = String(rawText || "").trim();
  if (!s) throw new Error("Empty model output");
  s = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  const first = s.indexOf("{");
  const last = s.lastIndexOf("}");
  if (first !== -1 && last !== -1 && last > first) {
    s = s.slice(first, last + 1);
  }
  const obj = JSON.parse(s);
  if (!obj || typeof obj !== "object" || !obj.homeTeam || !obj.awayTeam) {
    throw new Error("Missing required homeTeam / awayTeam fields");
  }
  return obj;
}

function buildServerAnalysisPrompt(fixture, hkjcOdds) {
  const preOdds = fixture.basic_meta?.preOdds || null;
  const preOddsLine = preOdds
    ? `已同步外圍實盤（必須優先沿用此精確球線與讓球主線，嚴禁盲目套用 2.75）：${preOdds.source || "External"} 1X2=${preOdds.homeWin ?? "--"}/${preOdds.draw ?? "--"}/${preOdds.awayWin ?? "--"}` +
      (preOdds.ahLine != null ? `, 讓球=${preOdds.ahLine > 0 ? "+" + preOdds.ahLine : preOdds.ahLine} (${preOdds.ahHome ?? "--"}/${preOdds.ahAway ?? "--"})` : "") +
      (preOdds.ouLine != null ? `, 大細=${preOdds.ouLine} (${preOdds.ouOver ?? "--"}/${preOdds.ouUnder ?? "--"})` : "")
    : "暫無預載外圍賠率，請即時搜尋 Pinnacle / Bet365 / 皇冠／澳彩當刻真實亞洲讓球與大小球主線（切忌盲目預設 2.75，須核實係 2.0 / 2.25 / 2.5 / 2.75 / 3.0 定 3.25）。";

  const hkjcLine = hkjcOdds
    ? `用戶已填香港馬會實盤：讓球 ${hkjcOdds.ahLine ?? "--"} (${hkjcOdds.ahHome ?? "--"}/${hkjcOdds.ahAway ?? "--"})，大小球 ${hkjcOdds.ouLine ?? "--"} (${hkjcOdds.ouOver ?? "--"}/${hkjcOdds.ouUnder ?? "--"})`
    : "用戶暫未填馬會賠率，hkjcOdds 可留空或省略。";

  return `你係頂級足球量化分析師。請使用 Google 即時搜尋嚴格 Fact-Check 以下比賽，並**只輸出一段完整合法嘅純 JSON**（嚴禁任何額外說明文字或 Markdown 標題；所有文字內容請用繁體中文／香港足球術語）：

【賽事資料】
- 聯賽：${fixture.league_name} (${fixture.league_code}) ${fixture.matchday || ""}
- 主隊：${fixture.home_team} (${fixture.home_en})
- 客隊：${fixture.away_team} (${fixture.away_en})
- 比賽日期（香港時間）：${fixture.match_date}（UTC 開波：${fixture.kickoff_utc}）
- ${preOddsLine}
- ${hkjcLine}

【必須嚴格遵守嘅 v3.8 16 大 Fact-Check 鐵律與 JSON 結構】
1. 核實當季最新積分榜排名、積分、勝和負及入失球，填入 home.rank / away.rank（絕不可挪用上季排名）。
2. 近況分開聯賽近 5 場 (leagueRecent5) 及盃賽／洲際近 5 場 (otherRecent5)，格式 [{date, comp, opponent, score, result:"W"|"D"|"L"}]。
3. 嚴格以近 10 場非十二碼數據填入 home/away.npxgLast10 {matches, npxgFor, npxgAgainst, npGoalsFor, npGoalsAgainst, penaltiesFor, penaltiesAgainst, excludePenalties:true, source}，並同步填入 home/away.xgFor 及 xgAgainst（切忌灌水，需貼合聯賽正常區間；同時務必如實核實近 10 場獲得／被判十二碼次數 penaltiesFor／penaltiesAgainst，系統會自動按每球十二碼 0.50 xG 折算加回，切勿喺 npxgFor 入面重複加十二碼）。
4. 純主場 home.venueSplit 與純作客 away.venueSplit：{matches, record, goals, npxgFor, npxgAgainst, xgFor, xgAgainst, over25Pct, bttsPct, cleanSheetPct, venueRating}，及 homeAdvantageAnalysis {homeAdvStrength, awayDropoffLevel, awayOvercomeChance, homeAtkAdj, awayAtkAdj, summary}（防重複扣傷兵：homeAtkAdj/awayAtkAdj 只計純主客場氣氛與場地適應，若 absentPlayers 已扣主力 atkDelta，切勿重複再扣傷兵因素）。
5. 上半場拆解 home/away.firstHalf {matches, record, goals, gf, ga, over05Pct, over15Pct, cleanSheetPct, styleTag} 及 firstHalfAnalysis {tempoAdj, summary}（注意：gf 與 ga 必須填「場均」數值如 0.75 / 0.45，嚴禁填全季總入失球數以免上半場 λ 爆表）。
6. 同級排名對手（雙方正常正選前提）handicapTierAnalysis {favoriteSide:"home"|"away", underdogSide:"home"|"away", normalLineupFilterVerified:true, favoriteVsUnderdogTier:{tierLabel, record, coverPct, busBreakingAbility:"strong"|"medium"|"weak", tacticalApproach, rating, samples:[字串陣列], note}, underdogVsFavoriteTier:{tierLabel, record, holdPct, tacticalStance:"park_bus"|"counter_threat"|"open_fight", resistanceLevel, rating, samples:[字串陣列], note}, tacticalClashSummary, lean:"讓球方"|"受讓方"|"均勢", summary}。
7. 終結診斷 home/away.finishing {matches, goalsFor, goalsAgainst, totalXgFor, totalXgAgainst, finishingTag, note} 及 finishingAnalysis {summary}。
8. 歐亞折算與造熱解盤 lineMovement {opening:{homeWin,draw,awayWin,ahLine,ahHome,ahAway,ouLine}, closing:{homeWin,draw,awayWin,ahLine,ahHome,ahAway,ouLine}, bookmakers:[{name,bookType:"big"|"small",returnRate,open1x2,close1x2,openAh,closeAh,openOu,closeOu,lean}], oddsAnalysis:{strengthTeam:"home"|"away"|"even", hotTeam:"home"|"away"|"none", linePattern:"static"|"similar_dog"|"similar_fav"|"jump_both_up"|"jump_both_down", heatOutcome:"auto"|"heat_success"|"heat_fail"|"mid_water_danger"|"neutral", euroAsiaCompare:"auto"|"lower_payout_home"|"lower_payout_away"|"overheat_home"|"overheat_away"|"aligned", devilsAdvocate, counterRefuted:true|false, counterConclusion}, stance, confidence, trapAlert, summary}（注意：oddsAnalysis 五個枚舉欄嚴禁填中文句子；hotTeam＝受熱方；heat_success＝受熱方升盤／降水造熱成功易出非受熱方；heat_fail＝受熱方降盤／升水阻盤反撐受熱方本人，切忌填反）。
9. 最新傷停與替補 VORP 頂層陣列 absentPlayers [{side:"home"|"away", name, status, roleType:"out"|"bench"|"gk", replacementName, replacementGrade:"equal"|"moderate"|"cliff", replacementStats, reason, atkDelta, defDelta, active:true|false}]（防守削弱 defDelta 填正數；長期舊傷 active 設 false）。
10. 臨場微結構 contextFactors {homeGk:"normal"|"backup_proven"|"backup_weak"|"super", awayGk, homeLookahead, awayLookahead, homeHeavyLegs, awayHeavyLegs, weather:"normal"|"cold_snow"|"heavy_rain", relocatedHome, homeZeroDm, awayZeroDm, highCardRisk}（防重複扣分：若 homeHeavyLegs 或 awayHeavyLegs 為 true，對應球隊 schedule.fatigueAdj 請填 0）。
11. 頂層必含：league, homeTeam (用「${fixture.home_team}」), awayTeam (用「${fixture.away_team}」), homeEnglishName, awayEnglishName, matchDate ("${fixture.match_date}"), leagueProfile {tags, description, avgHomeXg, avgAwayXg, rho}, tacticalOpennessAdj, h2h {summary, matches:[{date,comp,home,away,score}]}, news (字串陣列), externalOdds {source, homeWin, draw, awayWin, ahLine, ahHome, ahAway, ouLine, ouOver, ouUnder, htAhLine, htOuLine}, factCheckNotes [{item, status:"verified"|"manual", detail}]。

請確保輸出為 100% 合法 JSON 物件。`;
}

async function callGeminiGrounded(apiKey, model, promptText) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: {
        parts: [{
          text: "You are a strict quantitative football analyst. Always use Google Search to verify live 2026-27 season standings, injuries, recent scores, and odds. Output ONLY valid JSON matching the exact schema requested, with no prose outside the JSON object."
        }]
      },
      contents: [{ role: "user", parts: [{ text: promptText }] }],
      tools: [{ google_search: {} }],
      generationConfig: {
        temperature: 0.2
      }
    })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
  }
  const text = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("\n").trim();
  if (!text) throw new Error("Gemini returned empty response");
  return text;
}

async function repairJsonWithGemini(apiKey, model, brokenText) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{
        role: "user",
        parts: [{ text: "Fix and return ONLY valid JSON from the following text without dropping fields:\n\n" + brokenText.slice(0, 28000) }]
      }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.0
      }
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Gemini JSON repair HTTP ${res.status}`);
  return (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("\n").trim();
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { ok: false, error: "METHOD_NOT_ALLOWED", message: "請使用 POST 方法。" });
  }
  if (!requirePrivateAccess(req, res)) return;

  if (!isSupabaseConfigured()) {
    return sendJson(res, 503, { ok: false, error: "SUPABASE_NOT_CONFIGURED", message: "尚未設定 Supabase 雲端資料庫。" });
  }
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!geminiKey) {
    return sendJson(res, 503, {
      ok: false,
      error: "GEMINI_NOT_CONFIGURED",
      message: "尚未於 Vercel 設定 GEMINI_API_KEY。你可先於「賽事管理 ＆ AI 情報」複製指令或手動貼上 JSON。"
    });
  }

  try {
    const body = await readJsonBody(req);
    const fixtureId = String(body.fixtureId || "").trim();
    const forceRefresh = Boolean(body.forceRefresh);
    const incomingHkjc = body.hkjcOdds && typeof body.hkjcOdds === "object" ? body.hkjcOdds : null;

    if (!fixtureId) {
      return sendJson(res, 400, { ok: false, error: "MISSING_FIXTURE_ID", message: "缺少 fixtureId。" });
    }

    const fixRows = (await sbSelect("fixtures", `id=eq.${encodeURIComponent(fixtureId)}&limit=1`)) || [];
    const fixture = fixRows[0];
    if (!fixture) {
      return sendJson(res, 404, { ok: false, error: "FIXTURE_NOT_FOUND", message: "找不到對應球賽資料。" });
    }

    // 1. Check fresh cache unless forceRefresh
    const existingRows = (await sbSelect("match_analyses", `fixture_id=eq.${encodeURIComponent(fixtureId)}&limit=1`)) || [];
    const existing = existingRows[0] || null;
    if (!forceRefresh && existing && existing.analyzed_at) {
      const ageMs = Date.now() - new Date(existing.analyzed_at).getTime();
      if (ageMs < CACHE_TTL_MS) {
        const merged = {
          ...(existing.analysis_json || {}),
          ...(existing.hkjc_odds ? { hkjcOdds: existing.hkjc_odds } : {})
        };
        return sendJson(res, 200, {
          ok: true,
          cached: true,
          fixture,
          analysis: {
            fixtureId: existing.fixture_id,
            analysisJson: merged,
            hkjcOdds: existing.hkjc_odds || null,
            predictedScore: existing.predicted_score,
            confidenceScore: existing.confidence_score,
            verdictHeadline: existing.verdict_headline,
            modelUsed: existing.model_used,
            analyzedAt: existing.analyzed_at
          }
        });
      }
    }

    // 2. Call Gemini with Google Search Grounding
    const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
    const effectiveHkjc = incomingHkjc || existing?.hkjc_odds || null;
    const prompt = buildServerAnalysisPrompt(fixture, effectiveHkjc);
    const rawText = await callGeminiGrounded(geminiKey, model, prompt);

    let parsedJson;
    try {
      parsedJson = extractJsonObject(rawText);
    } catch {
      const repaired = await repairJsonWithGemini(geminiKey, model, rawText);
      parsedJson = extractJsonObject(repaired);
    }

    // Normalize top-level identity fields to stay synced with fixture
    parsedJson.homeTeam = parsedJson.homeTeam || fixture.home_team;
    parsedJson.awayTeam = parsedJson.awayTeam || fixture.away_team;
    parsedJson.homeEnglishName = parsedJson.homeEnglishName || fixture.home_en;
    parsedJson.awayEnglishName = parsedJson.awayEnglishName || fixture.away_en;
    parsedJson.matchDate = parsedJson.matchDate || fixture.match_date;
    parsedJson.league = parsedJson.league || fixture.league_name;
    if (effectiveHkjc) parsedJson.hkjcOdds = effectiveHkjc;

    // 3. Compute server-side summary fields and upsert into Supabase
    const summary = computeAnalysisSummary(parsedJson, effectiveHkjc);
    const nowIso = new Date().toISOString();
    const record = {
      fixture_id: fixtureId,
      analysis_json: parsedJson,
      hkjc_odds: effectiveHkjc,
      predicted_score: summary.predicted_score,
      confidence_score: summary.confidence_score,
      verdict_headline: summary.verdict_headline,
      model_used: model,
      analyzed_at: nowIso
    };

    await sbUpsert("match_analyses", record, "fixture_id");

    sendJson(res, 200, {
      ok: true,
      cached: false,
      fixture,
      analysis: {
        fixtureId,
        analysisJson: parsedJson,
        hkjcOdds: effectiveHkjc,
        predictedScore: summary.predicted_score,
        confidenceScore: summary.confidence_score,
        verdictHeadline: summary.verdict_headline,
        modelUsed: model,
        analyzedAt: nowIso
      }
    });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: "ANALYZE_FAILED",
      message: err.message || "AI 分析失敗，請稍後重試。"
    });
  }
}
