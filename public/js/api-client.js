/* ==========================================================================
   MatchPulse AI v4.1 — Cloud API Client & Seamless Offline/Demo Fallback
   Manages private ACCESS_PIN (persisted per device in localStorage),
   daily fixtures, on-demand Gemini AI analysis, and HKJC odds persistence.
   ========================================================================== */
(function (global) {
  "use strict";

  var PIN_STORAGE_KEY = "matchpulse_private_access_pin";
  var LOCAL_CACHE_KEY = "matchpulse_local_fixture_analyses_v1";

  var clientState = {
    mode: "local",          // 'cloud' | 'local'
    pinRequired: false,
    authenticated: true,
    configured: { supabase: false, gemini: false, footballData: false, oddsApi: false }
  };

  function getStoredPin() {
    try { return localStorage.getItem(PIN_STORAGE_KEY) || ""; } catch (e) { return ""; }
  }

  function setStoredPin(pin) {
    try {
      if (pin) localStorage.setItem(PIN_STORAGE_KEY, String(pin).trim());
      else localStorage.removeItem(PIN_STORAGE_KEY);
    } catch (e) {}
  }

  function getLocalAnalysisMap() {
    try { return JSON.parse(localStorage.getItem(LOCAL_CACHE_KEY) || "{}"); } catch (e) { return {}; }
  }

  function saveLocalAnalysisMap(map) {
    try { localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(map)); } catch (e) {}
  }

  function getTodayHktStr() {
    var d = new Date(Date.now() + 8 * 3600 * 1000);
    return d.toISOString().slice(0, 10);
  }

  function shiftDateStr(dateStr, deltaDays) {
    var parts = dateStr.split("-").map(Number);
    var dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays));
    return dt.toISOString().slice(0, 10);
  }

  function apiFetch(path, opts) {
    var o = opts || {};
    var headers = Object.assign({ "Content-Type": "application/json" }, o.headers || {});
    var pin = getStoredPin();
    if (pin) headers["x-access-pin"] = pin;

    return fetch(path, {
      method: o.method || "GET",
      cache: "no-store",
      headers: headers,
      body: o.body != null ? JSON.stringify(o.body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return { ok: false, error: "INVALID_JSON" }; }).then(function (data) {
        if (res.status === 401) {
          clientState.pinRequired = true;
          clientState.authenticated = false;
          var err401 = new Error((data && data.message) || "需要輸入私人存取密碼");
          err401.code = "UNAUTHORIZED";
          throw err401;
        }
        if (!res.ok || (data && data.ok === false)) {
          var err = new Error((data && data.message) || ("HTTP " + res.status));
          err.code = (data && data.error) || ("HTTP_" + res.status);
          throw err;
        }
        return data;
      });
    });
  }

  function init() {
    // If opened directly from disk (file:///), immediately run in seamless Local Demo Mode
    if (window.location.protocol === "file:") {
      clientState.mode = "local";
      clientState.pinRequired = false;
      clientState.authenticated = true;
      return Promise.resolve(Object.assign({}, clientState));
    }

    var pin = getStoredPin();
    var headers = pin ? { "x-access-pin": pin } : {};
    return fetch("/api/auth-check", { cache: "no-store", headers: headers })
      .then(function (res) {
        if (!res.ok) throw new Error("NO_BACKEND");
        return res.json();
      })
      .then(function (data) {
        clientState.configured = data.configured || {};
        clientState.pinRequired = Boolean(data.pinRequired);
        clientState.authenticated = Boolean(data.authenticated);
        clientState.mode = data.cloudReady ? "cloud" : "local";
        return Object.assign({}, clientState);
      })
      .catch(function () {
        clientState.mode = "local";
        clientState.pinRequired = false;
        clientState.authenticated = true;
        return Object.assign({}, clientState);
      });
  }

  function verifyPin(pin) {
    var cleaned = String(pin || "").trim();
    if (!cleaned) return Promise.resolve({ ok: false, message: "請輸入密碼" });
    return fetch("/api/auth-check", { cache: "no-store", headers: { "x-access-pin": cleaned } })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (data && data.authenticated) {
          setStoredPin(cleaned);
          clientState.authenticated = true;
          return { ok: true };
        }
        return { ok: false, message: "密碼不正確，請重試。" };
      })
      .catch(function () {
        return { ok: false, message: "連線驗證失敗，請稍後再試。" };
      });
  }

  function lockDevice() {
    setStoredPin("");
    clientState.authenticated = false;
  }

  function getFixtures(dateStr, leagueCode, tierCode) {
    var targetDate = dateStr || getTodayHktStr();
    var lg = (leagueCode || "ALL").toUpperCase();
    var tier = (tierCode || "ALL").toUpperCase();

    if (clientState.mode === "cloud") {
      return apiFetch("/api/fixtures?date=" + encodeURIComponent(targetDate) + "&league=" + encodeURIComponent(lg) + "&tier=" + encodeURIComponent(tier) + "&_t=" + Date.now());
    }

    // Local Demo Mode: build schedule from DEMO_DAILY_SCHEDULE + locally saved analyses
    var localMap = getLocalAnalysisMap();
    var all = (global.DEMO_DAILY_SCHEDULE || []).map(function (f) {
      var loc = localMap[f.id];
      if (loc) {
        return Object.assign({}, f, {
          analyzed: true,
          analysisSummary: {
            predictedScore: loc.predictedScore || "",
            confidenceScore: loc.confidenceScore ?? null,
            verdictHeadline: loc.verdictHeadline || "",
            modelUsed: loc.modelUsed || "local-saved",
            analyzedAt: loc.analyzedAt || "",
            hasHkjcOdds: Boolean(loc.hkjcOdds)
          }
        });
      }
      return f;
    });

    var dateCounts = {};
    all.forEach(function (f) {
      dateCounts[f.match_date] = (dateCounts[f.match_date] || 0) + 1;
    });

    var filtered = all.filter(function (f) {
      if (f.match_date !== targetDate) return false;
      if (lg !== "ALL" && f.league_code !== lg) return false;
      return true;
    });

    return Promise.resolve({
      ok: true,
      mode: "local",
      date: targetDate,
      todayHkt: getTodayHktStr(),
      dateCounts: dateCounts,
      fixtures: filtered
    });
  }

  function syncFixtures() {
    if (clientState.mode !== "cloud") {
      return Promise.resolve({
        ok: true,
        localDemo: true,
        message: "目前處於本機示範模式；部署至 Vercel 並設定 Supabase 後即可一鍵同步最新五大聯賽＋歐聯／歐霸賽程。"
      });
    }
    return apiFetch("/api/sync-fixtures", { method: "POST" });
  }

  function hasValidHkjcClient(o) {
    if (!o || typeof o !== "object") return false;
    var keys = ["ahHome", "ahAway", "ouOver", "ouUnder", "htAhHome", "htAhAway", "htOuOver", "htOuUnder"];
    return keys.some(function (k) { return o[k] != null && o[k] !== "" && Number.isFinite(Number(o[k])) && Number(o[k]) > 1; });
  }

  function getAnalysis(fixtureId) {
    if (clientState.mode === "cloud") {
      return apiFetch("/api/analysis?fixtureId=" + encodeURIComponent(fixtureId) + "&_t=" + Date.now());
    }

    var fixture = (global.DEMO_DAILY_SCHEDULE || []).find(function (f) { return f.id === fixtureId; }) || null;
    var localMap = getLocalAnalysisMap();
    if (localMap[fixtureId]) {
      var loc = localMap[fixtureId];
      var validLocHkjc = hasValidHkjcClient(loc.hkjcOdds) ? loc.hkjcOdds : null;
      return Promise.resolve({
        ok: true,
        analyzed: true,
        fixture: fixture || loc.fixtureMeta || null,
        analysis: {
          fixtureId: fixtureId,
          analysisJson: Object.assign({}, loc.analysisJson, validLocHkjc ? { hkjcOdds: validLocHkjc } : {}),
          hkjcOdds: validLocHkjc,
          predictedScore: loc.predictedScore || "",
          confidenceScore: loc.confidenceScore ?? null,
          verdictHeadline: loc.verdictHeadline || "",
          modelUsed: loc.modelUsed || "local",
          analyzedAt: loc.analyzedAt || ""
        }
      });
    }

    if (fixture && fixture.demoAnalysisKey && global.DEMO_MATCHES[fixture.demoAnalysisKey]) {
      var m = global.DEMO_MATCHES[fixture.demoAnalysisKey];
      return Promise.resolve({
        ok: true,
        analyzed: true,
        fixture: fixture,
        analysis: {
          fixtureId: fixtureId,
          analysisJson: m,
          hkjcOdds: m.hkjcOdds || null,
          predictedScore: fixture.analysisSummary?.predictedScore || "",
          confidenceScore: fixture.analysisSummary?.confidenceScore ?? null,
          verdictHeadline: fixture.analysisSummary?.verdictHeadline || "",
          modelUsed: "demo-prebuilt",
          analyzedAt: new Date().toISOString()
        }
      });
    }

    return Promise.resolve({
      ok: true,
      analyzed: false,
      fixture: fixture,
      analysis: null
    });
  }

  function triggerAnalyze(fixtureId, forceRefresh, hkjcOdds) {
    if (clientState.mode !== "cloud") {
      var err = new Error("目前為本機示範模式，尚未連接 Vercel 後端與 GEMINI_API_KEY。你可以撳「📋 複製 16 大鐵律指令」交俾 Gemini 再貼返 JSON 入去，或依 SETUP_GUIDE 部署上 Vercel 啟用一鍵 AI 分析！");
      err.code = "LOCAL_DEMO_MODE";
      return Promise.reject(err);
    }
    return apiFetch("/api/analyze", {
      method: "POST",
      body: { fixtureId: fixtureId, forceRefresh: Boolean(forceRefresh), hkjcOdds: hkjcOdds || null }
    });
  }

  function screenDay(dateStr, leagueCode, scope, tierCode) {
    var targetDate = dateStr || getTodayHktStr();
    var lg = (leagueCode || "ALL").toUpperCase();
    var tier = (tierCode || "ALL").toUpperCase();
    var sc = scope === "day" ? "day" : "next48h";
    if (clientState.mode === "cloud") {
      return apiFetch("/api/screen-day", {
        method: "POST",
        body: { date: targetDate, league: lg, tier: tier, scope: sc }
      });
    }
    // Local Demo preview of Off-Field Sniper Screener
    var sched = (global.DEMO_DAILY_SCHEDULE || []).filter(function (f) {
      return f.status !== "FINISHED";
    });
    var firstFix = sched[0] || { id: "demo-lecce-sassuolo", home_team: "萊切", away_team: "薩斯索羅", league_name: "意大利甲組聯賽", match_date: targetDate, kickoff_utc: "" };
    return Promise.resolve({
      ok: true,
      localDemo: true,
      scope: sc,
      dateRange: targetDate,
      screenedCount: sched.length,
      modelUsed: "demo-sniper",
      screenedAt: new Date().toISOString(),
      marketSummary: "（本機示範預覽）偵測到萊切 vs 薩斯索羅同時出現「客隊正選門將腦震盪＋主隊主力中堅停賽＋護級6分戰」3 項重大場外共振，方向最為明確。",
      topPicks: [
        {
          fixtureId: firstFix.id,
          homeTeam: firstFix.home_team,
          awayTeam: firstFix.away_team,
          league: firstFix.league_name,
          matchDate: firstFix.match_date,
          kickoffUtc: firstFix.kickoff_utc || "",
          offFieldScore: 88,
          grade: "S",
          factorCount: 3,
          suggestedDirection: "全場大 2.5 球",
          suggestedTrack: "FT O/U",
          offFieldFactors: [
            { type: "injury", label: "客隊正選龍門腦震盪", detail: "薩斯索羅正選杜拉迪缺陣，改派季初失誤偏多嘅副選梅歷把關。" },
            { type: "injury", label: "主隊中堅停賽", detail: "萊切防空核心加斯柏停賽，中路防線進一步削弱。" },
            { type: "motivation", label: "護級6分必搶戰", detail: "薩斯索羅10場不勝深陷降班區，作客無法死守必須對攻。" }
          ],
          oneLineVerdict: "雙防線關鍵缺人＋護級必須搶攻，場外因素高度鎖定全場大 2.5 球。",
          caution: "請部署上 Vercel 並設定 GEMINI_API_KEY 以即時掃描最新真實賽事，或使用「📋 複製海選指令」貼去 Gemini。"
        }
      ],
      avoidList: [
        { fixtureId: "", match: "中游無欲無求五五波", reason: "欠缺明顯場外傷停或戰意不對稱，屬純五五波建議跳過。" }
      ]
    });
  }

  function saveHkjcOdds(fixtureId, hkjcOdds, localFallbackJson, localSummary) {
    if (clientState.mode === "cloud") {
      return apiFetch("/api/save-match", {
        method: "POST",
        body: { action: "hkjc", fixtureId: fixtureId, hkjcOdds: hkjcOdds }
      });
    }
    var map = getLocalAnalysisMap();
    var existing = map[fixtureId] || { analysisJson: localFallbackJson };
    existing.hkjcOdds = hkjcOdds;
    if (localFallbackJson) existing.analysisJson = Object.assign({}, localFallbackJson, { hkjcOdds: hkjcOdds });
    if (localSummary) {
      existing.predictedScore = localSummary.predictedScore;
      existing.confidenceScore = localSummary.confidenceScore;
      existing.verdictHeadline = localSummary.verdictHeadline;
    }
    existing.analyzedAt = existing.analyzedAt || new Date().toISOString();
    map[fixtureId] = existing;
    saveLocalAnalysisMap(map);
    return Promise.resolve({ ok: true, localSaved: true });
  }

  function saveManualJson(fixtureId, analysisJson, hkjcOdds, localSummary) {
    var cleanHkjc = hasValidHkjcClient(hkjcOdds) ? hkjcOdds : null;
    if (clientState.mode === "cloud") {
      return apiFetch("/api/save-match", {
        method: "POST",
        body: { action: "json", fixtureId: fixtureId || null, analysisJson: analysisJson, hkjcOdds: cleanHkjc }
      });
    }
    var fid = fixtureId || null;
    if (!fid && analysisJson && analysisJson.homeTeam && analysisJson.awayTeam) {
      var foundDemo = (global.DEMO_DAILY_SCHEDULE || []).find(function (f) {
        return f.home_team === analysisJson.homeTeam && f.away_team === analysisJson.awayTeam;
      });
      if (foundDemo) {
        fid = foundDemo.id;
      } else {
        var dt = analysisJson.matchDate || getTodayHktStr();
        fid = "manual_" + (dt + "_" + analysisJson.homeTeam + "_" + analysisJson.awayTeam).replace(/\s+/g, "").slice(0, 48);
      }
    }
    var nowIso = new Date().toISOString();
    if (fid) {
      var map = getLocalAnalysisMap();
      var mergedLocalJson = Object.assign({}, analysisJson, { hkjcOdds: cleanHkjc });
      map[fid] = {
        analysisJson: mergedLocalJson,
        hkjcOdds: cleanHkjc,
        predictedScore: localSummary ? localSummary.predictedScore : "",
        confidenceScore: localSummary ? localSummary.confidenceScore : null,
        verdictHeadline: localSummary ? localSummary.verdictHeadline : "",
        modelUsed: "manual-json",
        analyzedAt: nowIso,
        fixtureMeta: {
          id: fid,
          home_team: analysisJson.homeTeam,
          away_team: analysisJson.awayTeam,
          home_en: analysisJson.homeEnglishName || analysisJson.homeTeam,
          away_en: analysisJson.awayEnglishName || analysisJson.awayTeam,
          match_date: analysisJson.matchDate || getTodayHktStr(),
          league_name: analysisJson.league || "手動匯入賽事"
        }
      };
      saveLocalAnalysisMap(map);
    }
    return Promise.resolve({ ok: true, localSaved: true, fixtureId: fid, analyzedAt: nowIso });
  }

  function fetchLiveOdds(payload) {
    if (clientState.mode !== "cloud") {
      return Promise.reject(new Error("目前處於本機示範模式；部署至 Vercel 並設定免費 ODDS_API_KEY 後即可一鍵拉取 Pinnacle 當刻讓球＋大小球主線。"));
    }
    return apiFetch("/api/live-odds", { method: "POST", body: payload || {} });
  }

  global.ApiClient = {
    getState: function () { return Object.assign({}, clientState); },
    getTodayHktStr: getTodayHktStr,
    shiftDateStr: shiftDateStr,
    init: init,
    verifyPin: verifyPin,
    lockDevice: lockDevice,
    getFixtures: getFixtures,
    syncFixtures: syncFixtures,
    getAnalysis: getAnalysis,
    triggerAnalyze: triggerAnalyze,
    screenDay: screenDay,
    saveHkjcOdds: saveHkjcOdds,
    saveManualJson: saveManualJson,
    fetchLiveOdds: fetchLiveOdds
  };
})(window);
