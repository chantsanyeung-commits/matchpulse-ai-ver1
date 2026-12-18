/* ==========================================================================
   POST /api/screen-day — Off-Field Factor Sniper Screener (Top 3–4 Value Picks)
   maxDuration: 60s (configured in vercel.json)
   Body: { date?: "YYYY-MM-DD", league?: "ALL"|code, scope?: "next48h"|"day" }
   Scans upcoming unplayed Top-5 + UCL/UEL fixtures in ONE Gemini Search call
   to surface matches where off-field factors already dictate a clear direction.
   ========================================================================== */
import { sendJson, requirePrivateAccess, readJsonBody } from "./_lib/auth.js";
import { isSupabaseConfigured, sbSelect } from "./_lib/supabase.js";
import { buildLeagueFilterQuery, getTodayHktStr, shiftDateStr } from "./_lib/leagues.js";

function extractJsonObject(rawText) {
  let s = String(rawText || "").trim();
  if (!s) throw new Error("Empty screener output");
  s = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  const first = s.indexOf("{");
  const last = s.lastIndexOf("}");
  if (first !== -1 && last !== -1 && last > first) {
    s = s.slice(first, last + 1);
  }
  const obj = JSON.parse(s);
  if (!obj || typeof obj !== "object" || !Array.isArray(obj.topPicks)) {
    throw new Error("Missing topPicks array in screener output");
  }
  return obj;
}

function formatHktTime(iso) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "--:--";
  const hkt = new Date(d.getTime() + 8 * 3600 * 1000);
  return hkt.toISOString().slice(5, 16).replace("T", " ") + " HKT";
}

function buildScreenerPrompt(fixtures, scopeLabel) {
  const listText = fixtures.map((f, idx) => {
    const pre = f.basic_meta?.preOdds;
    const oddsStr = pre && (pre.homeWin || pre.ouLine)
      ? `｜參考盤 1X2:${pre.homeWin || "--"}/${pre.draw || "--"}/${pre.awayWin || "--"} 大細:${pre.ouLine || "--"}`
      : "";
    return `${idx + 1}. [id=${f.id}] ${f.league_name} | ${f.home_team} (${f.home_en}) vs ${f.away_team} (${f.away_en}) | 開波 ${formatHktTime(f.kickoff_utc)}${oddsStr}`;
  }).join("\n");

  return `你係專攻「場外因素錯價」嘅頂級足球狙擊手分析師。
請使用 Google 即時搜尋嚴格 Fact-Check 以下 ${fixtures.length} 場「未開波」足球賽事（範圍：${scopeLabel}），專門幫我篩選出**【擁有最多重大場外因素、已經令場波形成單邊明確投注方向】**嘅 **Top 3 場**（若高質場次充足最多 4 場；若全部都係五五波無明顯場外因素就只列 1–2 場甚至空陣列，寧缺毋濫！）。

【候選未開波賽事名單】
${listText}

【六大核心「場外因素」核查雷達（必須以即時搜尋核實，嚴禁憑空虛構）】
1. **突發關鍵傷停／防線門將斷崖 (type: "injury")**：正選龍門突發傷停改派弱副選、雙正選中堅齊停、唯一純防中停賽、頭號射手／核心大腦臨時缺陣。
2. **極端體能債／賽程不對稱／留力陷阱 (type: "fatigue")**：剛於 3–4 日前踢完歐戰客場硬仗／120 分鐘／十人應戰 vs 對手單線休足 7 日以逸待勞；或 3–4 日後有爭冠／歐戰生死戰被迫輪換留力。
3. **戰意極度不對稱 (type: "motivation")**：護級 6 分必死戰／爭冠搶分戰 vs 已提早鎖定出線或中游無欲無求例行公事。
4. **更衣室動盪／換帥／異地主場 (type: "chaos")**：剛炒領隊看守教頭帶隊、將帥不和、主力雪藏罷訓、球會危機、移師中立場或閉門作賽。
5. **極端氣候／場地／嚴哨微結構 (type: "weather")**：嚴寒落雪 (≤2°C)、暴雨爛地壓抑入球，或特定嚴哨球證執法火爆對決。
6. **聰明錢盤口異常背書 (type: "odds")**：上述場外因素已觸發外圍尖莊（Pinnacle／主流歐莊）搶先升盤或急降水確認單邊方向。

【四大一票否決（見到直接放落 avoidList，絕不列入 topPicks）】
- 無明顯場外因素落差嘅中游五五波（純擲銀仔）
- 雙方人腳齊整但紅牌變數極大嘅火爆打吡五五波
- 強隊讓超過 -1.75 深盤兼下週中有歐戰容易領先收油輸盤
- 已經完場或查無確實場外異動嘅賽事

【請只輸出一段 100% 合法嘅純 JSON（繁體中文／香港足球術語，嚴禁額外文字）】
{
  "screenedCount": ${fixtures.length},
  "marketSummary": "1–2 句點評今輪邊幾場場外因素最集中、整體值唔值得重手出擊",
  "topPicks": [
    {
      "fixtureId": "必須完全照抄上面名單 [id=...] 內嘅字串",
      "homeTeam": "主隊中文名",
      "awayTeam": "客隊中文名",
      "league": "聯賽名",
      "matchDate": "YYYY-MM-DD",
      "offFieldScore": 85,
      "grade": "S 或 A 或 B",
      "factorCount": 3,
      "suggestedDirection": "明確單邊方向，如：主勝 / 讓球主 -0.5 / 受讓客 +0.75 / 全場細 2.5 球",
      "suggestedTrack": "FT AH 或 FT O/U 或 1st Half",
      "offFieldFactors": [
        { "type": "injury|fatigue|motivation|chaos|weather|odds", "label": "4–8字短標籤", "detail": "一句核實後嘅具體場外事實" }
      ],
      "oneLineVerdict": "一句講清點解呢幾個場外因素已經鎖死投注方向",
      "caution": "開波前最後需確認嘅 1 個臨場風險位（如正選名單／馬會水位）"
    }
  ],
  "avoidList": [
    { "fixtureId": "...", "match": "主隊 vs 客隊", "reason": "一句點解唔值得買（五五波／打吡亂局／無場外優勢）" }
  ]
}`;
}

async function callGeminiGrounded(apiKey, model, promptText) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: {
        parts: [{
          text: "You are an elite football betting screener specializing in off-field situational edges (injuries, goalkeeper crises, European fatigue, motivation gaps, locker-room chaos, weather, and sharp line moves). Always use Google Search to verify real current team news and schedules. Output ONLY valid JSON matching the exact schema."
        }]
      },
      contents: [{ role: "user", parts: [{ text: promptText }] }],
      tools: [{ google_search: {} }],
      generationConfig: { temperature: 0.2 }
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
  const text = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("\n").trim();
  if (!text) throw new Error("Gemini returned empty screener response");
  return text;
}

async function repairJson(apiKey, model, brokenText) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{
        role: "user",
        parts: [{ text: "Fix and return ONLY valid JSON matching {screenedCount, marketSummary, topPicks, avoidList}:\n\n" + brokenText.slice(0, 26000) }]
      }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.0 }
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
      message: "尚未設定 GEMINI_API_KEY。你可以改用旁邊嘅「📋 複製海選指令」貼去 Gemini 網頁版免費篩選！"
    });
  }

  try {
    const body = await readJsonBody(req);
    const todayHkt = getTodayHktStr();
    const baseDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || "")) ? String(body.date) : todayHkt;
    const scope = body.scope === "day" ? "day" : "next48h";
    const league = String(body.league || "ALL").toUpperCase();
    const tier = String(body.tier || "ALL").toUpperCase();

    const endDate = scope === "next48h" ? shiftDateStr(baseDate, 1) : baseDate;
    const query = `match_date=gte.${encodeURIComponent(baseDate)}&match_date=lte.${encodeURIComponent(endDate)}${buildLeagueFilterQuery(league, tier)}&order=kickoff_utc.asc&limit=160`;

    const rows = (await sbSelect("fixtures", query)) || [];
    const nowMs = Date.now();

    // Only screen upcoming unplayed matches (ignore FINISHED or already kicked off > 15m ago)
    const upcoming = rows.filter((f) => {
      if (f.status === "FINISHED" || f.status === "LIVE") return false;
      const kMs = new Date(f.kickoff_utc).getTime();
      if (Number.isFinite(kMs) && kMs < nowMs - 15 * 60 * 1000) return false;
      return true;
    }).slice(0, 24);

    if (!upcoming.length) {
      return sendJson(res, 200, {
        ok: true,
        empty: true,
        scope,
        dateRange: scope === "next48h" ? `${baseDate} ~ ${endDate}` : baseDate,
        screenedCount: 0,
        marketSummary: "此日期範圍內暫無「未開波」嘅目標聯賽球賽可供篩選（請先同步最新賽程或切換到未來比賽日）。",
        topPicks: [],
        avoidList: []
      });
    }

    const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
    const scopeLabel = scope === "next48h" ? `${baseDate} 至 ${endDate} (48小時未開波)` : `${baseDate} 未開波`;
    const prompt = buildScreenerPrompt(upcoming, scopeLabel);
    const rawText = await callGeminiGrounded(geminiKey, model, prompt);

    let parsed;
    try {
      parsed = extractJsonObject(rawText);
    } catch {
      const repaired = await repairJson(geminiKey, model, rawText);
      parsed = extractJsonObject(repaired);
    }

    // Reconcile fixtureIds against actual DB rows so every pick opens cleanly on click
    const byId = {};
    upcoming.forEach((f) => { byId[f.id] = f; });

    const normalizedPicks = (parsed.topPicks || []).slice(0, 4).map((p) => {
      let matched = byId[p.fixtureId] || null;
      if (!matched) {
        const hLow = String(p.homeTeam || "").toLowerCase();
        const aLow = String(p.awayTeam || "").toLowerCase();
        matched = upcoming.find((f) =>
          (hLow && (f.home_team.toLowerCase().includes(hLow) || f.home_en.toLowerCase().includes(hLow))) ||
          (aLow && (f.away_team.toLowerCase().includes(aLow) || f.away_en.toLowerCase().includes(aLow)))
        ) || null;
      }
      return {
        fixtureId: matched ? matched.id : (p.fixtureId || ""),
        homeTeam: matched ? matched.home_team : (p.homeTeam || "--"),
        awayTeam: matched ? matched.away_team : (p.awayTeam || "--"),
        league: matched ? matched.league_name : (p.league || "--"),
        matchDate: matched ? matched.match_date : (p.matchDate || baseDate),
        kickoffUtc: matched ? matched.kickoff_utc : "",
        offFieldScore: Math.max(0, Math.min(100, Number(p.offFieldScore) || 75)),
        grade: ["S", "A", "B"].includes(String(p.grade || "").toUpperCase()) ? String(p.grade).toUpperCase() : "A",
        factorCount: Number(p.factorCount) || (Array.isArray(p.offFieldFactors) ? p.offFieldFactors.length : 2),
        suggestedDirection: String(p.suggestedDirection || "待進入深度精算確認"),
        suggestedTrack: String(p.suggestedTrack || "FT AH"),
        offFieldFactors: Array.isArray(p.offFieldFactors) ? p.offFieldFactors.slice(0, 5) : [],
        oneLineVerdict: String(p.oneLineVerdict || ""),
        caution: String(p.caution || "開波前請核對正式正選名單與馬會即時賠率。")
      };
    });

    sendJson(res, 200, {
      ok: true,
      empty: false,
      scope,
      dateRange: scope === "next48h" ? `${baseDate} ~ ${endDate}` : baseDate,
      screenedCount: upcoming.length,
      modelUsed: model,
      screenedAt: new Date().toISOString(),
      marketSummary: String(parsed.marketSummary || ""),
      topPicks: normalizedPicks,
      avoidList: Array.isArray(parsed.avoidList) ? parsed.avoidList.slice(0, 8) : []
    });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: "SCREEN_FAILED",
      message: err.message || "場外因素海選掃描失敗，請稍後重試。"
    });
  }
}
