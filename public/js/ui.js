/* ==========================================================================
   MatchPulse AI v4.1 — Daily Matchday Lobby + Private Lock + Single-Match UI
   ========================================================================== */
(function (global) {
  "use strict";

  var E = global.MatchEngine;
  var P = global.MatchPrompts;
  var API = global.ApiClient;

  var TIERS_UI = [
    { id: "ALL",           label: "🌐 全部馬會賽事 (30)" },
    { id: "EU_TOP",        label: "⭐ 歐洲主流＋歐戰 (8)" },
    { id: "EU_VALUE",      label: "💎 歐洲次級油水 (10)" },
    { id: "EU_CUPS",       label: "🏆 歐洲盃賽 (5)" },
    { id: "ASIA_AMERICAS", label: "🌏 亞美馬會盤 (7)" }
  ];

  var LEAGUES_UI = [
    { code: "ALL",  tier: "ALL",           label: "本板塊全部" },
    // EU_TOP (8)
    { code: "PL",   tier: "EU_TOP",        label: "🏴󠁧󠁢󠁥󠁮󠁧󠁿 英超" },
    { code: "SA",   tier: "EU_TOP",        label: "🇮🇹 意甲" },
    { code: "PD",   tier: "EU_TOP",        label: "🇪🇸 西甲" },
    { code: "BL1",  tier: "EU_TOP",        label: "🇩🇪 德甲" },
    { code: "FL1",  tier: "EU_TOP",        label: "🇫🇷 法甲" },
    { code: "CL",   tier: "EU_TOP",        label: "⭐ 歐聯" },
    { code: "EL",   tier: "EU_TOP",        label: "🟠 歐霸" },
    { code: "UECL", tier: "EU_TOP",        label: "🟢 歐協聯" },
    // EU_VALUE (10)
    { code: "ELC",  tier: "EU_VALUE",      label: "🏴󠁧󠁢󠁥󠁮󠁧󠁿 英冠" },
    { code: "ELO",  tier: "EU_VALUE",      label: "🏴󠁧󠁢󠁥󠁮󠁧󠁿 英甲" },
    { code: "DED",  tier: "EU_VALUE",      label: "🇳🇱 荷甲" },
    { code: "PPL",  tier: "EU_VALUE",      label: "🇵🇹 葡超" },
    { code: "BPL",  tier: "EU_VALUE",      label: "🇧🇪 比甲" },
    { code: "TSL",  tier: "EU_VALUE",      label: "🇹🇷 土超" },
    { code: "SPL",  tier: "EU_VALUE",      label: "🏴󠁧󠁢󠁳󠁣󠁴󠁿 蘇超" },
    { code: "BL2",  tier: "EU_VALUE",      label: "🇩🇪 德乙" },
    { code: "SD",   tier: "EU_VALUE",      label: "🇪🇸 西乙" },
    { code: "SB",   tier: "EU_VALUE",      label: "🇮🇹 意乙" },
    // EU_CUPS (5)
    { code: "FAC",  tier: "EU_CUPS",       label: "🏆 足總盃" },
    { code: "EFLC", tier: "EU_CUPS",       label: "🏆 英聯盃" },
    { code: "CIT",  tier: "EU_CUPS",       label: "🏆 意盃" },
    { code: "CDR",  tier: "EU_CUPS",       label: "🏆 國王盃" },
    { code: "DFB",  tier: "EU_CUPS",       label: "🏆 德國盃" },
    // ASIA_AMERICAS (7)
    { code: "J1",   tier: "ASIA_AMERICAS", label: "🇯🇵 日職" },
    { code: "ALEA", tier: "ASIA_AMERICAS", label: "🇦🇺 澳職" },
    { code: "SAU",  tier: "ASIA_AMERICAS", label: "🇸🇦 沙職" },
    { code: "MLS",  tier: "ASIA_AMERICAS", label: "🇺🇸 美職" },
    { code: "LMX",  tier: "ASIA_AMERICAS", label: "🇲🇽 墨超" },
    { code: "BSA",  tier: "ASIA_AMERICAS", label: "🇧🇷 巴甲" },
    { code: "ARG",  tier: "ASIA_AMERICAS", label: "🇦🇷 阿甲" }
  ];

  var state = {
    activeView: "lobby",         // 'lobby' | 'predict' | 'studio' | 'analytics' | 'setup'
    activeStudioTab: "odds",
    activeAnalyticsTab: 1,
    activeSetupTab: "prompt",
    scoreDisplayMode: "matrix",
    selectedScore: null,
    lobbyDate: API.getTodayHktStr(),
    lobbyTier: "ALL",
    lobbyLeague: "ALL",
    lobbyFixtures: [],
    lobbyDateCounts: {},
    lobbyHideFinished: true,
    screenerResult: null,
    autoSyncedOnce: false,
    activeFixture: null,         // Currently selected fixture row from Lobby
    activeFixtureAnalyzed: true,
    activeAnalysisMeta: null,
    hkjcOddsSource: "external",  // 'external' | 'json_hkjc' | 'prefilled' | 'manual'
    isSavingJson: false,
    currentMatch: null,
    lastCalc: null,
    toastTimer: null
  };

  function $(id) { return document.getElementById(id); }

  function normTeamKey(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/\(.*?\)|（.*?）/g, "")
      .replace(/[\s\-_.'’·,\/]+/g, "")
      .replace(/^(fc|afc|cf|sc|ac|as|ss|rc|rcd|ud|cd|ca|sd|sv|vfl|vfb|tsg|rb|fk|sk|bk|if|ik|nk|gnk|paok|aek)/i, "")
      .replace(/(fc|afc|cf|sc|ac)$/i, "")
      .trim();
  }

  function isSameTeam(a, b) {
    var na = normTeamKey(a);
    var nb = normTeamKey(b);
    if (!na || !nb) return false;
    if (na === nb) return true;
    return na.length >= 2 && nb.length >= 2 && (na.indexOf(nb) !== -1 || nb.indexOf(na) !== -1);
  }

  function fixtureMatchesObj(fix, obj) {
    if (!fix || !obj) return false;
    var hObj = [obj.homeTeam, obj.homeEnglishName].filter(Boolean);
    var aObj = [obj.awayTeam, obj.awayEnglishName].filter(Boolean);
    var hFix = [fix.home_team, fix.home_en].filter(Boolean);
    var aFix = [fix.away_team, fix.away_en].filter(Boolean);
    var homeOk = hObj.some(function (x) { return hFix.some(function (y) { return isSameTeam(x, y); }); });
    var awayOk = aObj.some(function (x) { return aFix.some(function (y) { return isSameTeam(x, y); }); });
    return homeOk && awayOk;
  }

  function findMatchingLobbyFixture(obj) {
    if (!obj) return null;
    if (state.activeFixture && fixtureMatchesObj(state.activeFixture, obj)) {
      return state.activeFixture;
    }
    var list = Array.isArray(state.lobbyFixtures) ? state.lobbyFixtures : [];
    var matched = list.filter(function (f) { return fixtureMatchesObj(f, obj); });
    if (!matched.length) return null;
    matched.sort(function (a, b) {
      var aMan = a.source === "manual" ? 1 : 0;
      var bMan = b.source === "manual" ? 1 : 0;
      if (aMan !== bMan) return aMan - bMan;
      var aExact = (obj.matchDate && a.match_date === obj.matchDate) ? 0 : 1;
      var bExact = (obj.matchDate && b.match_date === obj.matchDate) ? 0 : 1;
      return aExact - bExact;
    });
    return matched[0];
  }

  function setSelectValueSafe(id, val, fallback) {
    var el = $(id);
    if (!el) return;
    var target = val != null ? String(val) : "";
    var exists = false;
    for (var i = 0; i < el.options.length; i++) {
      if (el.options[i].value === target) { exists = true; break; }
    }
    el.value = exists ? target : (fallback != null ? String(fallback) : (el.options[0] ? el.options[0].value : ""));
  }

  function formatTimeHktNow() {
    var d = new Date(Date.now() + 8 * 3600 * 1000);
    return d.toISOString().slice(11, 19);
  }

  // -------------------------------------------------------------------------
  // Toast & Clipboard
  // -------------------------------------------------------------------------
  function showToast(msg, isError) {
    var box = $("toastBox");
    box.textContent = msg;
    box.className = "toast" + (isError ? " error" : "");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { box.classList.add("hidden"); }, 3800);
  }

  function copyTextSafe(text, successMsg) {
    var ok = false;
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-9999px";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      ok = document.execCommand("copy");
      document.body.removeChild(ta);
    } catch (e) {
      ok = false;
    }
    if (ok) { showToast(successMsg || "✅ 已複製到剪貼簿！", false); return; }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(function () {
        showToast(successMsg || "✅ 已複製到剪貼簿！", false);
      }).catch(function () {
        showToast("⚠️ 無法自動存取剪貼簿，請手動複製。", true);
      });
    } else {
      showToast("⚠️ 無法自動存取剪貼簿，請手動複製。", true);
    }
  }

  // -------------------------------------------------------------------------
  // Private Lock Screen (ACCESS_PIN)
  // -------------------------------------------------------------------------
  function updateModeBadges() {
    var st = API.getState();
    var isCloud = st.mode === "cloud";
    var badgeText = isCloud
      ? (st.pinRequired ? "🟢 雲端私人模式 (已鎖保護)" : "🟢 雲端即時模式")
      : "🟡 本機示範模式 (免 Key 離線可用)";
    var badgeCls = isCloud ? "pill pill-emerald" : "pill pill-amber";

    $("sideModeBadge").textContent = isCloud ? "🟢 雲端私人模式" : "🟡 本機示範模式";
    $("sideModeBadge").className = badgeCls;
    $("lobbyModeBadge").textContent = badgeText;
    $("lobbyModeBadge").className = badgeCls;
    $("sideLockBtn").classList.toggle("hidden", !(isCloud && st.pinRequired));
  }

  function showLockOverlay(show, errMsg) {
    var ov = $("privateLockOverlay");
    ov.classList.toggle("hidden", !show);
    var errEl = $("pinErrorMsg");
    if (errMsg) {
      errEl.textContent = errMsg;
      errEl.classList.remove("hidden");
    } else {
      errEl.classList.add("hidden");
    }
    if (show) {
      setTimeout(function () { var inp = $("pinInput"); if (inp) inp.focus(); }, 60);
    }
  }

  function submitPin() {
    var pin = ($("pinInput").value || "").trim();
    if (!pin) { showLockOverlay(true, "請輸入私人存取密碼。"); return; }
    var btn = $("pinUnlockBtn");
    btn.disabled = true;
    btn.textContent = "驗證中...";
    API.verifyPin(pin).then(function (res) {
      btn.disabled = false;
      btn.textContent = "🔓 解鎖並記住此裝置";
      if (res.ok) {
        $("pinInput").value = "";
        showLockOverlay(false);
        updateModeBadges();
        loadLobbyFixtures();
        showToast("🔓 已解鎖私人模式，此裝置已記住登入！", false);
      } else {
        showLockOverlay(true, res.message || "密碼錯誤，請重試。");
      }
    });
  }

  function lockDevice() {
    API.lockDevice();
    showLockOverlay(true, "已安全鎖定此裝置，再次使用請輸入密碼。");
  }

  function handleApiError(err) {
    if (err && err.code === "UNAUTHORIZED") {
      showLockOverlay(true, "私人密碼已過期或需要驗證，請重新輸入。");
      return;
    }
    showToast("❌ " + ((err && err.message) || "操作失敗"), true);
  }

  // -------------------------------------------------------------------------
  // Navigation & Tabs
  // -------------------------------------------------------------------------
  function toggleSidebar(open) {
    $("sidebar").classList.toggle("open", Boolean(open));
    $("sidebarBackdrop").classList.toggle("hidden", !open);
  }

  function switchView(view) {
    state.activeView = view;
    var map = {
      lobby: ["navLobby", "viewLobby"],
      predict: ["navPredict", "viewPredict"],
      studio: ["navStudio", "viewStudio"],
      analytics: ["navAnalytics", "viewAnalytics"],
      setup: ["navSetup", "viewSetup"]
    };
    Object.keys(map).forEach(function (k) {
      $(map[k][0]).classList.toggle("active", k === view);
      $(map[k][1]).classList.toggle("hidden", k !== view);
    });
    toggleSidebar(false);
    if (view === "lobby") {
      $("topMatchName").textContent = "📅 每日賽程大廳";
      $("topMatchSub").textContent = "香港馬會 30 大聯賽與盃賽 · 場外因素狙擊 ｜ " + state.lobbyDate;
      loadLobbyFixtures();
    } else if (state.currentMatch) {
      $("topMatchName").textContent = state.currentMatch.homeTeam + " VS " + state.currentMatch.awayTeam;
      $("topMatchSub").textContent = (state.currentMatch.league || "") + " ｜ " + (state.currentMatch.matchDate || "");
    }
    if (view === "setup") {
      updatePasteBindHint();
      if (state.activeSetupTab === "history") renderHistoryList();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function switchStudioTab(tab) {
    state.activeStudioTab = tab;
    var map = {
      odds: ["studioBtnOdds", "studioPaneOdds"],
      npxg: ["studioBtnNpxg", "studioPaneNpxg"],
      peer: ["studioBtnPeer", "studioPanePeer"],
      euroasia: ["studioBtnEuroasia", "studioPaneEuroasia"],
      context: ["studioBtnContext", "studioPaneContext"]
    };
    Object.keys(map).forEach(function (k) {
      $(map[k][0]).classList.toggle("active", k === tab);
      $(map[k][1]).classList.toggle("hidden", k !== tab);
    });
  }

  function switchAnalyticsTab(num) {
    state.activeAnalyticsTab = num;
    for (var i = 1; i <= 5; i++) {
      $("deepBtn" + i).classList.toggle("active", i === num);
      $("deepPane" + i).classList.toggle("hidden", i !== num);
    }
  }

  function switchSetupTab(tab) {
    state.activeSetupTab = tab;
    var map = {
      prompt: ["setupTabBtnPrompt", "setupPanePrompt"],
      paste: ["setupTabBtnPaste", "setupPanePaste"],
      quick: ["setupTabBtnQuick", "setupPaneQuick"],
      history: ["setupTabBtnHistory", "setupPaneHistory"]
    };
    Object.keys(map).forEach(function (k) {
      $(map[k][0]).classList.toggle("active", k === tab);
      $(map[k][1]).classList.toggle("hidden", k !== tab);
    });
    if (tab === "history") renderHistoryList();
    if (tab === "paste") updatePasteBindHint();
  }

  function switchScoreDisplay(mode) {
    state.scoreDisplayMode = mode;
    $("scoreViewBtnMatrix").className = "btn btn-sm " + (mode === "matrix" ? "btn-primary" : "btn-secondary");
    $("scoreViewBtnTop9").className = "btn btn-sm " + (mode === "top9" ? "btn-primary" : "btn-secondary");
    $("scoreMatrixContainer").classList.toggle("hidden", mode !== "matrix");
    $("scoreTop9Container").classList.toggle("hidden", mode !== "top9");
  }

  // -------------------------------------------------------------------------
  // VIEW 0: Daily Matchday Lobby
  // -------------------------------------------------------------------------
  function formatKickoffHkt(isoStr) {
    var d = new Date(isoStr);
    if (!Number.isFinite(d.getTime())) return "--:--";
    var hkt = new Date(d.getTime() + 8 * 3600 * 1000);
    return hkt.toISOString().slice(11, 16) + " HKT";
  }

  function renderLobbyDateStrip() {
    var today = API.getTodayHktStr();
    var offsets = [
      { delta: -1, label: "昨日" },
      { delta: 0,  label: "今日" },
      { delta: 1,  label: "明日" },
      { delta: 2,  label: "+2 日" },
      { delta: 3,  label: "+3 日" }
    ];
    $("lobbyDatePicker").value = state.lobbyDate;

    $("lobbyDateStrip").innerHTML = offsets.map(function (o) {
      var ds = API.shiftDateStr(today, o.delta);
      var cnt = state.lobbyDateCounts[ds] || 0;
      var active = ds === state.lobbyDate;
      return '<button type="button" class="date-chip' + (active ? " active" : "") + '" onclick="AppUI.selectLobbyDate(\'' + ds + '\')">' +
        "<span>" + o.label + '</span><span class="mono" style="font-size:10.5px;opacity:0.75;">' + ds.slice(5) + "</span>" +
        '<span class="date-chip-count mono">' + cnt + "</span>" +
      "</button>";
    }).join("");

    $("sideTodayCount").textContent = String(state.lobbyDateCounts[today] || 0);
  }

  function renderLobbyLeagueFilters() {
    if ($("lobbyTierFilters")) {
      $("lobbyTierFilters").innerHTML = TIERS_UI.map(function (t) {
        var active = state.lobbyTier === t.id;
        return '<button type="button" class="league-pill' + (active ? " active" : "") + '" style="font-weight:800;" onclick="AppUI.selectLobbyTier(\'' + t.id + '\')">' + t.label + "</button>";
      }).join("");
    }

    // Build compact Sub-League pills:
    // - If a specific Tier is selected: show ALL leagues in that Tier.
    // - If Tier is ALL: show EU_TOP core + any league that actually has fixtures on the selected date!
    var activeCodesToday = {};
    (state.lobbyFixtures || []).forEach(function (f) {
      if (f && f.league_code) activeCodesToday[f.league_code] = (activeCodesToday[f.league_code] || 0) + 1;
    });

    var subList = LEAGUES_UI.filter(function (lg) {
      if (lg.code === "ALL") return true;
      if (state.lobbyTier !== "ALL") return lg.tier === state.lobbyTier;
      return lg.tier === "EU_TOP" || activeCodesToday[lg.code] > 0 || lg.code === state.lobbyLeague;
    });

    $("lobbyLeagueFilters").innerHTML = subList.map(function (lg) {
      var active = state.lobbyLeague === lg.code;
      var cnt = lg.code !== "ALL" && activeCodesToday[lg.code] ? (" (" + activeCodesToday[lg.code] + ")") : "";
      return '<button type="button" class="league-pill' + (active ? " active" : "") + '" onclick="AppUI.selectLobbyLeague(\'' + lg.code + '\')">' + lg.label + cnt + "</button>";
    }).join("");
  }

  var SCREENER_CACHE_KEY = "matchpulse_screener_cache_v1";

  function isFixtureEnded(f) {
    if (!f) return false;
    if (f.status === "FINISHED") return true;
    if (f.status === "LIVE") return false;
    if (f.kickoff_utc) {
      var kMs = new Date(f.kickoff_utc).getTime();
      if (Number.isFinite(kMs) && kMs < Date.now() - 2 * 3600 * 1000) return true;
    }
    return false;
  }

  function toggleHideFinished(checked) {
    state.lobbyHideFinished = Boolean(checked);
    if ($("lobbyHideFinished")) $("lobbyHideFinished").checked = state.lobbyHideFinished;
    renderLobbyFixtures();
  }

  function getScreenerCacheKey(dateStr, tier, league, scope) {
    return [dateStr || "", tier || "ALL", league || "ALL", scope || "next48h"].join("|");
  }

  function loadCachedScreener(dateStr, tier, league, scope) {
    try {
      var map = JSON.parse(localStorage.getItem(SCREENER_CACHE_KEY) || "{}");
      var hit = map[getScreenerCacheKey(dateStr, tier, league, scope)];
      if (hit && hit.screenedAt && (Date.now() - new Date(hit.screenedAt).getTime()) < 3 * 3600 * 1000) {
        return hit;
      }
    } catch (e) {}
    return null;
  }

  function saveCachedScreener(dateStr, tier, league, scope, res) {
    try {
      var map = JSON.parse(localStorage.getItem(SCREENER_CACHE_KEY) || "{}");
      map[getScreenerCacheKey(dateStr, tier, league, scope)] = res;
      localStorage.setItem(SCREENER_CACHE_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function factorIcon(type) {
    var map = {
      injury: "🚑",
      fatigue: "⚡",
      motivation: "🔥",
      chaos: "🌪️",
      weather: "🌧️",
      odds: "💰"
    };
    return map[String(type || "").toLowerCase()] || "📌";
  }

  function renderScreenerPanel(res) {
    var box = $("lobbyScreenerPanel");
    if (!box) return;
    if (!res) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }

    var picks = res.topPicks || [];
    var avoids = res.avoidList || [];
    var picksHtml = picks.length
      ? '<div class="sniper-grid">' + picks.map(function (p, idx) {
          var gCls = p.grade === "S" ? " grade-S" : "";
          var gradePill = p.grade === "S" ? "pill-emerald" : (p.grade === "A" ? "pill-cyan" : "pill-amber");
          var factorsHtml = (p.offFieldFactors || []).map(function (fc) {
            return '<div class="factor-chip">' + factorIcon(fc.type) + " <strong>" + E.esc(fc.label || "場外因素") + "：</strong>" + E.esc(fc.detail || "") + "</div>";
          }).join("");
          var kickoffTxt = p.kickoffUtc ? formatKickoffHkt(p.kickoffUtc) : (p.matchDate || "");
          var openBtn = p.fixtureId
            ? '<button type="button" class="btn btn-primary btn-sm" style="width:100%;justify-content:center;margin-top:auto;" onclick="AppUI.openFixture(\'' + E.esc(p.fixtureId) + '\')">⚡ 進入此場做 v3.8 深度精算 →</button>'
            : "";

          return '<div class="sniper-card' + gCls + '">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">' +
              '<span class="pill ' + gradePill + ' mono" style="font-size:10.5px;">#' + (idx + 1) + " · " + E.esc(p.grade || "A") + " 級 · " + E.safeNum(p.offFieldScore, 80) + "分</span>" +
              '<span class="pill pill-violet" style="font-size:10px;">🔥 ' + E.safeNum(p.factorCount, (p.offFieldFactors || []).length) + " 項場外共振</span>" +
            "</div>" +
            '<div>' +
              '<div style="font-size:11px;color:var(--text-muted);">' + E.esc(p.league || "") + " · " + E.esc(p.matchDate || "") + (kickoffTxt ? (" " + E.esc(kickoffTxt)) : "") + "</div>" +
              '<div style="font-size:15.5px;font-weight:900;color:#fff;margin-top:2px;">' + E.esc(p.homeTeam) + " vs " + E.esc(p.awayTeam) + "</div>" +
            "</div>" +
            '<div class="sniper-direction-box">🎯 明確方向：' + E.esc(p.suggestedDirection || "--") + ' <span class="pill" style="font-size:9.5px;margin-left:4px;">' + E.esc(p.suggestedTrack || "") + "</span></div>" +
            '<div class="factor-list">' + factorsHtml + "</div>" +
            '<div style="font-size:11.5px;color:#e2e8f0;line-height:1.45;">💡 ' + E.esc(p.oneLineVerdict || "") + "</div>" +
            '<div style="font-size:11px;color:var(--amber);">⚠️ ' + E.esc(p.caution || "") + "</div>" +
            openBtn +
          "</div>";
        }).join("") + "</div>"
      : '<div class="card-subtle" style="text-align:center;padding:18px;font-size:12.5px;color:var(--amber);">🚫 今輪未偵測到足夠強大嘅單邊場外錯價賽事，寧缺毋濫，建議觀望！</div>';

    var avoidHtml = avoids.length
      ? '<div class="card-subtle" style="display:flex;flex-direction:column;gap:6px;"><strong style="font-size:11.5px;color:var(--rose);">🚫 已自動踢走嘅五五波／高風險場次（建議唔好掂）</strong><div style="display:flex;flex-wrap:wrap;gap:6px;">' +
        avoids.map(function (a) {
          return '<span class="pill pill-rose" style="font-size:10.5px;">' + E.esc(a.match || "--") + "：" + E.esc(a.reason || "") + "</span>";
        }).join("") + "</div></div>"
      : "";

    box.innerHTML =
      '<div class="sniper-panel">' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">' +
          '<div>' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
              '<strong style="font-size:15px;color:#fff;">🏆 場外因素重心狙擊榜（' + E.esc(res.dateRange || state.lobbyDate) + "）</strong>" +
              '<span class="pill pill-emerald mono" style="font-size:10.5px;">已掃描 ' + E.safeNum(res.screenedCount, 0) + " 場未開波</span>" +
              (res.modelUsed ? '<span class="pill" style="font-size:10px;">' + E.esc(res.modelUsed) + "</span>" : "") +
            "</div>" +
            '<div style="font-size:12px;color:var(--text-secondary);margin-top:4px;">' + E.esc(res.marketSummary || "") + "</div>" +
          "</div>" +
          '<button type="button" class="btn btn-ghost btn-sm" onclick="AppUI.closeScreenerPanel()">✕ 收起</button>' +
        "</div>" +
        picksHtml +
        avoidHtml +
      "</div>";
    box.classList.remove("hidden");
  }

  function closeScreenerPanel() {
    state.screenerResult = null;
    renderScreenerPanel(null);
  }

  function runOffFieldScreener() {
    var scopeEl = $("screenerScopeSelect");
    var scope = scopeEl ? scopeEl.value : "next48h";
    var btn = $("btnRunScreener");
    var banner = $("screenerProgressBanner");
    if (btn) { btn.disabled = true; btn.textContent = "⏳ 掃描中..."; }
    if (banner) banner.classList.remove("hidden");

    API.screenDay(state.lobbyDate, state.lobbyLeague, scope, state.lobbyTier)
      .then(function (res) {
        if (btn) { btn.disabled = false; btn.textContent = "🎯 一鍵 AI 掃描 Top 3 重心"; }
        if (banner) banner.classList.add("hidden");
        state.screenerResult = res;
        if (!res.localDemo) saveCachedScreener(state.lobbyDate, state.lobbyTier, state.lobbyLeague, scope, res);
        renderScreenerPanel(res);
        showToast(res.topPicks && res.topPicks.length
          ? ("🎯 已從 " + res.screenedCount + " 場未開波比賽中鎖定 " + res.topPicks.length + " 場場外因素重心！")
          : "ℹ️ 掃描完成：暫無符合高強度場外錯價條件嘅場次。", false);
      })
      .catch(function (err) {
        if (btn) { btn.disabled = false; btn.textContent = "🎯 一鍵 AI 掃描 Top 3 重心"; }
        if (banner) banner.classList.add("hidden");
        handleApiError(err);
      });
  }

  function copyOffFieldScreenerPrompt() {
    var list = (state.lobbyFixtures || []).filter(function (f) { return !isFixtureEnded(f); });
    var tierObj = TIERS_UI.find(function (t) { return t.id === state.lobbyTier; });
    var tierTxt = tierObj ? tierObj.label : "全部馬會賽事";
    var scopeLabel = state.lobbyDate + " (" + (state.lobbyLeague === "ALL" ? tierTxt : state.lobbyLeague) + " · 未開波)";
    var txt = P.buildOffFieldScreenerPrompt(list, scopeLabel);
    copyTextSafe(txt, "📋 已複製「場外因素重心海選指令」（含 " + list.length + " 場未開波名單）！貼去 Gemini 即可！");
  }

  function renderLobbyFixtures() {
    var rawList = state.lobbyFixtures || [];
    var hiddenCount = 0;
    var list = state.lobbyHideFinished
      ? rawList.filter(function (f) {
          if (isFixtureEnded(f)) { hiddenCount++; return false; }
          return true;
        })
      : rawList;
    var box = $("lobbyFixturesContainer");
    var notice = $("lobbyHiddenNotice");
    if (notice) {
      if (hiddenCount > 0) {
        notice.innerHTML = '<span>🧹 已自動隱藏 <strong>' + hiddenCount + '</strong> 場已完場／已開波嘅賽事，集中顯示仲買得嘅未開波場次。</span><button type="button" class="btn btn-ghost btn-sm" onclick="AppUI.toggleHideFinished(false)">顯示全部 (' + rawList.length + "場)</button>";
        notice.classList.remove("hidden");
      } else {
        notice.classList.add("hidden");
        notice.innerHTML = "";
      }
    }

    if (!list.length) {
      var availDates = Object.keys(state.lobbyDateCounts || {}).filter(function (k) { return state.lobbyDateCounts[k] > 0; }).sort();
      var jumpBtns = availDates.slice(0, 4).map(function (ds) {
        return '<button type="button" class="btn btn-secondary btn-sm" onclick="AppUI.selectLobbyDate(\'' + ds + '\')">📅 跳去 ' + ds.slice(5) + " (" + state.lobbyDateCounts[ds] + "場)</button>";
      }).join("");

      box.innerHTML =
        '<div class="card text-center" style="padding:36px 20px;display:flex;flex-direction:column;align-items:center;gap:10px;">' +
          '<div style="font-size:28px;">' + (hiddenCount > 0 ? "✅" : "📭") + "</div>" +
          '<div style="font-size:14px;font-weight:800;color:#fff;">' + E.esc(state.lobbyDate) + (hiddenCount > 0 ? (" 所有 " + hiddenCount + " 場比賽均已開波／完場") : " 暫無符合篩選條件嘅球賽") + "</div>" +
          '<div style="font-size:12px;color:var(--text-muted);max-width:440px;">' + (hiddenCount > 0 ? "你可以切換去「明日」搵仲未開波嘅波，或者撳下面按鈕顯示已完場紀錄。" : "你可以切換上方其他日期，或撳「🔄 同步最新賽程」即時拉取未來 7 日五大聯賽＋歐聯／歐霸名單。") + "</div>" +
          '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:4px;">' +
            (hiddenCount > 0 ? '<button type="button" class="btn btn-secondary btn-sm" onclick="AppUI.toggleHideFinished(false)">👀 顯示今日已完場 (' + hiddenCount + "場)</button>" : '<button type="button" class="btn btn-primary btn-sm" onclick="AppUI.syncCloudFixtures()">🔄 同步最新賽程</button>') +
            (state.lobbyLeague !== "ALL" ? '<button type="button" class="btn btn-secondary btn-sm" onclick="AppUI.selectLobbyLeague(\'ALL\')">顯示全部聯賽</button>' : "") +
            jumpBtns +
          "</div>" +
        "</div>";
      return;
    }

    // Group by league_name preserving kickoff order
    var groups = {};
    var order = [];
    list.forEach(function (f) {
      var key = f.league_name || f.league_code || "其他賽事";
      if (!groups[key]) { groups[key] = []; order.push(key); }
      groups[key].push(f);
    });

    box.innerHTML = order.map(function (lgName) {
      var items = groups[lgName];
      var cards = items.map(function (f) {
        var isFin = f.status === "FINISHED";
        var isLive = f.status === "LIVE";
        var centerPill = (isFin || isLive) && f.home_score != null && f.away_score != null
          ? '<span class="fixture-vs-pill mono" style="color:' + (isLive ? "var(--rose)" : "var(--amber)") + ';">' + f.home_score + " - " + f.away_score + "</span>"
          : '<span class="fixture-vs-pill mono">' + formatKickoffHkt(f.kickoff_utc) + "</span>";

        var statusPill = isFin
          ? '<span class="pill" style="font-size:10px;">完場</span>'
          : (isLive ? '<span class="pill pill-rose" style="font-size:10px;">🔴 進行中</span>' : '<span style="font-size:11px;color:var(--text-dim);">' + E.esc(f.matchday || "未開波") + "</span>");

        var bottomHtml = "";
        if (f.analyzed && f.analysisSummary) {
          var s = f.analysisSummary;
          bottomHtml =
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
              '<span class="pill pill-emerald" style="font-size:10.5px;">✅ 已分析 · 波膽 ' + E.esc(s.predictedScore || "--") + "</span>" +
              (s.confidenceScore != null ? '<span class="pill pill-amber mono" style="font-size:10.5px;">★ ' + s.confidenceScore + "/100</span>" : "") +
            "</div>" +
            '<span style="color:var(--cyan);font-weight:700;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:240px;">' + E.esc(s.verdictHeadline || "點擊查看完整報告 →") + "</span>";
        } else {
          bottomHtml =
            '<span class="pill pill-cyan" style="font-size:10.5px;">⚡ 待分析（按需點擊即跑 AI）</span>' +
            '<span style="color:var(--text-muted);font-size:11px;">點擊進入分析 →</span>';
        }

        return '<button type="button" class="fixture-card' + (f.analyzed ? " is-analyzed" : "") + '" onclick="AppUI.openFixture(\'' + E.esc(f.id) + '\')">' +
          '<div class="fixture-top-row">' +
            '<span class="mono">' + E.esc(f.match_date) + "</span>" +
            statusPill +
          "</div>" +
          '<div class="fixture-teams-row">' +
            '<div class="fixture-team home"><span class="mini-crest home">' + E.esc(E.getTeamInitials(f.home_team, f.home_en)) + '</span><span class="fixture-team-name">' + E.esc(f.home_team) + "</span></div>" +
            centerPill +
            '<div class="fixture-team away"><span class="mini-crest away">' + E.esc(E.getTeamInitials(f.away_team, f.away_en)) + '</span><span class="fixture-team-name">' + E.esc(f.away_team) + "</span></div>" +
          "</div>" +
          '<div class="fixture-bottom-row">' + bottomHtml + "</div>" +
        "</button>";
      }).join("");

      return '<div class="league-group">' +
        '<div class="league-group-head">' +
          '<div style="display:flex;align-items:center;gap:8px;"><strong style="font-size:14px;color:#fff;">⚽ ' + E.esc(lgName) + '</strong><span class="pill mono" style="font-size:10.5px;">' + items.length + " 場</span></div>" +
        "</div>" +
        '<div class="fixture-grid">' + cards + "</div>" +
      "</div>";
    }).join("");
  }

  function loadLobbyFixtures() {
    renderLobbyLeagueFilters();
    API.getFixtures(state.lobbyDate, state.lobbyLeague, state.lobbyTier)
      .then(function (data) {
        state.lobbyFixtures = data.fixtures || [];
        state.lobbyDateCounts = data.dateCounts || {};
        renderLobbyDateStrip();
        renderLobbyLeagueFilters();
        renderLobbyFixtures();

        // Auto-sync once automatically when cloud database is brand-new & completely empty
        var totalAcrossWindow = Object.keys(state.lobbyDateCounts).reduce(function (acc, k) {
          return acc + (state.lobbyDateCounts[k] || 0);
        }, 0);
        if (data.mode === "cloud" && totalAcrossWindow === 0 && !state.autoSyncedOnce) {
          state.autoSyncedOnce = true;
          showToast("🔄 首次偵測到資料庫未有賽程，正自動同步未來 7 日馬會 30 大聯賽名單...", false);
          syncCloudFixtures();
        }
      })
      .catch(handleApiError);
  }

  function selectLobbyDate(dateStr) {
    if (!dateStr) return;
    state.lobbyDate = dateStr;
    // Automatically show finished results when user explicitly inspects past dates (e.g. Yesterday)
    var today = API.getTodayHktStr();
    state.lobbyHideFinished = (dateStr >= today);
    if ($("lobbyHideFinished")) $("lobbyHideFinished").checked = state.lobbyHideFinished;
    var scopeEl = $("screenerScopeSelect");
    var cached = loadCachedScreener(state.lobbyDate, state.lobbyTier, state.lobbyLeague, scopeEl ? scopeEl.value : "next48h");
    state.screenerResult = cached;
    renderScreenerPanel(cached);
    loadLobbyFixtures();
  }

  function selectLobbyTier(tierId) {
    state.lobbyTier = tierId || "ALL";
    state.lobbyLeague = "ALL";
    var scopeEl = $("screenerScopeSelect");
    var cached = loadCachedScreener(state.lobbyDate, state.lobbyTier, state.lobbyLeague, scopeEl ? scopeEl.value : "next48h");
    state.screenerResult = cached;
    renderScreenerPanel(cached);
    loadLobbyFixtures();
  }

  function selectLobbyLeague(code) {
    state.lobbyLeague = code || "ALL";
    var scopeEl = $("screenerScopeSelect");
    var cached = loadCachedScreener(state.lobbyDate, state.lobbyTier, state.lobbyLeague, scopeEl ? scopeEl.value : "next48h");
    state.screenerResult = cached;
    renderScreenerPanel(cached);
    loadLobbyFixtures();
  }

  function syncCloudFixtures() {
    var btn = $("lobbySyncBtn");
    btn.disabled = true;
    btn.textContent = "⏳ 同步中...";
    API.syncFixtures()
      .then(function (res) {
        btn.disabled = false;
        btn.textContent = "🔄 同步最新賽程";
        if (res.localDemo) {
          showToast("ℹ️ " + res.message, false);
        } else if (res.syncedCount === 0) {
          showToast("⚠️ 同步完成但未來 7 日暫抓到 0 場（來源：" + ((res.sourcesUsed || []).join(", ") || "無") + "）", true);
          loadLobbyFixtures();
        } else {
          showToast("✅ 已同步 " + res.syncedCount + " 場未來 7 日香港馬會 30 大聯賽與盃賽賽程！", false);
          loadLobbyFixtures();
        }
      })
      .catch(function (err) {
        btn.disabled = false;
        btn.textContent = "🔄 同步最新賽程";
        handleApiError(err);
      });
  }

  // -------------------------------------------------------------------------
  // Open Fixture from Daily Lobby (0s Cache Hit OR On-Demand Launchpad)
  // -------------------------------------------------------------------------
  function formatLiveOddsSummary(o) {
    if (!o || typeof o !== "object") return "";
    var parts = [];
    if (o.homeWin && o.draw && o.awayWin) {
      parts.push("1X2 " + Number(o.homeWin).toFixed(2) + "/" + Number(o.draw).toFixed(2) + "/" + Number(o.awayWin).toFixed(2));
    }
    if (o.ahLine != null && o.ahHome && o.ahAway) {
      var ln = Number(o.ahLine);
      parts.push("讓球 " + (ln > 0 ? "+" + ln : ln) + " (" + Number(o.ahHome).toFixed(2) + "/" + Number(o.ahAway).toFixed(2) + ")");
    }
    if (o.ouLine != null && o.ouOver && o.ouUnder) {
      parts.push("大小球 " + o.ouLine + " (" + Number(o.ouOver).toFixed(2) + "/" + Number(o.ouUnder).toFixed(2) + ")");
    }
    return parts.join(" ｜ ");
  }

  function renderLaunchpadLiveOddsBadge(preOdds) {
    var el = $("uaLiveOddsBadge");
    if (!el) return;
    var txt = formatLiveOddsSummary(preOdds);
    if (!txt) {
      el.classList.add("hidden");
      el.textContent = "";
      return;
    }
    el.textContent = "📡 " + ((preOdds && preOdds.source) || "外圍實盤") + "：" + txt;
    el.classList.remove("hidden");
  }

  function clearLaunchpadHkjc() {
    ["uaAhLine", "uaAhHome", "uaAhAway", "uaOuLine", "uaOuOver", "uaOuUnder"].forEach(function (id) {
      if ($(id)) $(id).value = "";
    });
    renderLaunchpadLiveOddsBadge(null);
  }

  function clearPrefilledHkjcSilent() {
    [
      "promptHkjcAhLine", "promptHkjcAhHome", "promptHkjcAhAway",
      "promptHkjcOuLine", "promptHkjcOuOver", "promptHkjcOuUnder",
      "promptHkjc1x2H", "promptHkjc1x2D", "promptHkjc1x2A",
      "promptHkjcHtAhLine", "promptHkjcHtAhHome", "promptHkjcHtAhAway",
      "promptHkjcHtOuLine", "promptHkjcHtOuOver", "promptHkjcHtOuUnder"
    ].forEach(function (id) { if ($(id)) $(id).value = ""; });
  }

  function openFixture(fixtureId) {
    var prevFixtureId = state.activeFixture ? String(state.activeFixture.id) : null;
    API.getAnalysis(fixtureId)
      .then(function (data) {
        state.activeFixture = data.fixture || null;
        state.activeFixtureAnalyzed = Boolean(data.analyzed);
        state.activeAnalysisMeta = data.analysis || null;

        var f = data.fixture;
        if (f) {
          if (prevFixtureId !== String(f.id)) {
            clearLaunchpadHkjc();
          }
          var prevPromptH = ($("promptHome").value || "").trim();
          var prevPromptA = ($("promptAway").value || "").trim();
          var samePromptMatch = prevPromptH && prevPromptA && isSameTeam(prevPromptH, f.home_team) && isSameTeam(prevPromptA, f.away_team);
          if ((prevPromptH || prevPromptA) && !samePromptMatch) {
            clearPrefilledHkjcSilent();
          }
          $("promptHome").value = f.home_team || "";
          $("promptAway").value = f.away_team || "";
          $("promptDate").value = f.match_date || API.getTodayHktStr();
          updatePromptPreview();
        }

        if (data.analyzed && data.analysis && data.analysis.analysisJson) {
          $("unanalyzedPanel").classList.add("hidden");
          $("analyzedDashboardWrap").classList.remove("hidden");
          $("btnSaveHkjcTop").classList.remove("hidden");
          $("btnRefreshAi").classList.remove("hidden");
          if ($("btnCopyPromptTop")) $("btnCopyPromptTop").classList.remove("hidden");
          if ($("btnRepasteJsonTop")) $("btnRepasteJsonTop").classList.remove("hidden");
          var atStr = data.analysis.analyzedAt ? new Date(data.analysis.analyzedAt).toLocaleString("zh-HK") : "已快取";
          $("ctxBarStatus").textContent = "✅ 已快取分析 (" + (data.analysis.modelUsed || "AI") + " · " + atStr + ")";
          $("ctxBarStatus").className = "pill pill-emerald";
          loadMatchData(data.analysis.analysisJson, false, false);
          switchView("predict");
        } else {
          // Show On-Demand Launchpad for this specific unanalyzed fixture
          $("unanalyzedPanel").classList.remove("hidden");
          $("analyzedDashboardWrap").classList.add("hidden");
          $("btnSaveHkjcTop").classList.add("hidden");
          $("btnRefreshAi").classList.add("hidden");
          if ($("btnCopyPromptTop")) $("btnCopyPromptTop").classList.add("hidden");
          if ($("btnRepasteJsonTop")) $("btnRepasteJsonTop").classList.add("hidden");
          $("ctxBarStatus").textContent = "⚡ 待分析（按需點擊即跑 AI）";
          $("ctxBarStatus").className = "pill pill-amber";
          if (f) {
            $("uaLeague").textContent = (f.league_name || f.league_code) + (f.matchday ? (" · " + f.matchday) : "");
            $("uaKickoff").textContent = f.match_date + " · " + formatKickoffHkt(f.kickoff_utc);
            $("uaTitle").textContent = f.home_team + " VS " + f.away_team;
            $("topMatchName").textContent = f.home_team + " VS " + f.away_team;
            $("topMatchSub").textContent = (f.league_name || "") + " · 尚未生成分析";
            renderLaunchpadLiveOddsBadge(f.basic_meta && f.basic_meta.preOdds ? f.basic_meta.preOdds : null);
          }
          switchView("predict");
        }
      })
      .catch(handleApiError);
  }

  function readLaunchpadHkjc() {
    var ahLine = E.parseLineInput($("uaAhLine").value);
    var ahHome = E.safeNum($("uaAhHome").value, null);
    var ahAway = E.safeNum($("uaAhAway").value, null);
    var ouLine = E.parseLineInput($("uaOuLine").value);
    var ouOver = E.safeNum($("uaOuOver").value, null);
    var ouUnder = E.safeNum($("uaOuUnder").value, null);
    if (ahLine == null && ahHome == null && ahAway == null && ouOver == null && ouUnder == null) return null;
    return { ahLine: ahLine, ahHome: ahHome, ahAway: ahAway, ouLine: ouLine != null ? ouLine : 2.5, ouOver: ouOver, ouUnder: ouUnder };
  }

  function triggerAiAnalysis(forceRefresh) {
    if (!state.activeFixture) {
      showToast("⚠️ 請先由「每日賽程大廳」揀選一場球賽！", true);
      return;
    }
    var banner = $("aiProgressBanner");
    var refreshBtn = $("btnRefreshAi");
    banner.classList.remove("hidden");
    refreshBtn.disabled = true;

    var dashMatchesActive = !!(state.currentMatch && isSameTeam(state.currentMatch.homeTeam, state.activeFixture.home_team) && isSameTeam(state.currentMatch.awayTeam, state.activeFixture.away_team));
    var rawDashHkjc = (state.hkjcOddsSource !== "external" && dashMatchesActive) ? readCurrentHkjcPayload() : null;
    var hkjc = forceRefresh ? (hasValidOddsObj(rawDashHkjc) ? rawDashHkjc : null) : readLaunchpadHkjc();

    API.triggerAnalyze(state.activeFixture.id, Boolean(forceRefresh), hkjc)
      .then(function (data) {
        banner.classList.add("hidden");
        refreshBtn.disabled = false;
        state.activeFixtureAnalyzed = true;
        state.activeAnalysisMeta = data.analysis;
        $("unanalyzedPanel").classList.add("hidden");
        $("analyzedDashboardWrap").classList.remove("hidden");
        $("btnSaveHkjcTop").classList.remove("hidden");
        $("btnRefreshAi").classList.remove("hidden");
        if ($("btnCopyPromptTop")) $("btnCopyPromptTop").classList.remove("hidden");
        if ($("btnRepasteJsonTop")) $("btnRepasteJsonTop").classList.remove("hidden");
        var tag = data.cached ? "✅ 讀取雲端快取" : "🤖 AI 剛生成並已存庫";
        $("ctxBarStatus").textContent = tag + " (" + (data.analysis.modelUsed || "Gemini") + ")";
        $("ctxBarStatus").className = "pill pill-emerald";
        loadMatchData(data.analysis.analysisJson, true, false);
        showToast(data.cached ? "⚡ 秒開雲端快取分析！" : "✅ AI 聯網分析完成並已寫入資料庫！", false);
      })
      .catch(function (err) {
        banner.classList.add("hidden");
        refreshBtn.disabled = false;
        handleApiError(err);
      });
  }

  function copyPromptForActiveFixture() {
    var f = state.activeFixture;
    var m = state.currentMatch;
    var home = (f && f.home_team) || (m && m.homeTeam) || "";
    var away = (f && f.away_team) || (m && m.awayTeam) || "";
    var matchDate = (f && f.match_date) || (m && m.matchDate) || API.getTodayHktStr();
    if (!home || !away) { copy16RulePrompt(); return; }

    var pre = {};
    var isUnanalyzedVisible = $("unanalyzedPanel") && !$("unanalyzedPanel").classList.contains("hidden");
    var dashMatchesActive = !!(m && isSameTeam(m.homeTeam, home) && isSameTeam(m.awayTeam, away));
    if (isUnanalyzedVisible) {
      var lp = readLaunchpadHkjc();
      if (lp) {
        pre = {
          ahLineRaw: ($("uaAhLine").value || "").trim(), ahHome: lp.ahHome, ahAway: lp.ahAway,
          ouLineRaw: ($("uaOuLine").value || "").trim(), ouOver: lp.ouOver, ouUnder: lp.ouUnder,
          hasFtAh: lp.ahLine != null || lp.ahHome != null || lp.ahAway != null,
          hasFtOu: lp.ouOver != null || lp.ouUnder != null
        };
      }
    } else if (state.hkjcOddsSource !== "external" && dashMatchesActive) {
      // Carry over genuine HKJC odds already loaded/edited in the analysis dashboard
      var dash = readCurrentHkjcPayload();
      var ahRaw = ($("inAhLine").value || "").trim();
      var ouRaw = ($("inOuLine").value || "").trim();
      var htAhRaw = ($("inHtAhLine").value || "").trim();
      var htOuRaw = ($("inHtOuLine").value || "").trim();
      var hasFtAh = dash.ahHome != null || dash.ahAway != null;
      var hasFtOu = dash.ouOver != null || dash.ouUnder != null;
      var hasHtAh = dash.htAhHome != null || dash.htAhAway != null;
      var hasHtOu = dash.htOuOver != null || dash.htOuUnder != null;
      pre = {
        ahLineRaw: ahRaw, ahHome: dash.ahHome, ahAway: dash.ahAway,
        ouLineRaw: ouRaw, ouOver: dash.ouOver, ouUnder: dash.ouUnder,
        htAhLineRaw: htAhRaw, htAhHome: dash.htAhHome, htAhAway: dash.htAhAway,
        htOuLineRaw: htOuRaw, htOuOver: dash.htOuOver, htOuUnder: dash.htOuUnder,
        hasFtAh: hasFtAh, hasFtOu: hasFtOu, hasHtAh: hasHtAh, hasHtOu: hasHtOu
      };
    } else {
      // If user prefilled HKJC odds in Setup Tab 1 for this exact match, carry them over
      var pf = getPrefilledHkjcOdds();
      var pH = ($("promptHome").value || "").trim();
      var pA = ($("promptAway").value || "").trim();
      if (pf.hasAnyCore && ((!pH && !pA) || (isSameTeam(pH, home) && isSameTeam(pA, away)))) {
        pre = pf;
      }
    }

    $("promptHome").value = home;
    $("promptAway").value = away;
    $("promptDate").value = matchDate;
    updatePromptPreview();

    var txt = P.build16RuleGeminiPrompt(home, away, matchDate, pre);
    copyTextSafe(txt, "📋 已複製「" + home + " vs " + away + "」16 大鐵律指令！拎完最新 JSON 後撳「📥 重貼更新 JSON」即可覆寫");
  }

  function openRepasteJson() {
    var ta = $("jsonInput");
    if (ta) ta.value = "";
    switchView("setup");
    switchSetupTab("paste");
    updatePasteBindHint();
    setTimeout(function () {
      var box = $("jsonInput");
      if (box) box.focus();
    }, 60);
  }

  function readCurrentHkjcPayload() {
    return {
      ahLine: E.parseLineInput($("inAhLine").value),
      ahHome: E.safeNum($("inAhHomeOdds").value, null),
      ahAway: E.safeNum($("inAhAwayOdds").value, null),
      ouLine: E.parseLineInput($("inOuLine").value),
      ouOver: E.safeNum($("inOuOverOdds").value, null),
      ouUnder: E.safeNum($("inOuUnderOdds").value, null),
      htAhLine: E.parseLineInput($("inHtAhLine").value),
      htAhHome: E.safeNum($("inHtAhHomeOdds").value, null),
      htAhAway: E.safeNum($("inHtAhAwayOdds").value, null),
      htOuLine: E.parseLineInput($("inHtOuLine").value),
      htOuOver: E.safeNum($("inHtOuOverOdds").value, null),
      htOuUnder: E.safeNum($("inHtOuUnderOdds").value, null)
    };
  }

  function saveHkjcToCloud() {
    if (!state.currentMatch || !state.lastCalc) {
      showToast("⚠️ 尚未載入已分析賽事。", true);
      return;
    }
    var fid = state.activeFixture ? state.activeFixture.id : null;
    if (!fid) {
      showToast("ℹ️ 目前為獨立示範／手動場次，馬會賠率已即時套用。", false);
      return;
    }
    var payload = readCurrentHkjcPayload();
    var summary = {
      predictedScore: state.lastCalc.predictedScore.label,
      confidenceScore: state.lastCalc.verdict.confidence.score,
      verdictHeadline: state.lastCalc.verdict.headline
    };
    API.saveHkjcOdds(fid, payload, state.currentMatch, summary)
      .then(function (res) {
        showToast(res.localSaved ? "💾 已儲存馬會賠率於本機快取！" : "💾 已儲存馬會賠率至雲端，手機與電腦即時同步！", false);
      })
      .catch(handleApiError);
  }

  function updatePasteBindHint() {
    var el = $("pasteBindHint");
    if (!el) return;
    if (state.activeFixture) {
      var f = state.activeFixture;
      var actionTxt = state.activeFixtureAnalyzed
        ? "貼上新 JSON 後會即時覆寫並顯示最新分析！"
        : "貼上 JSON 後會自動綁定並儲存至此場！";
      el.innerHTML = '🎯 目前已綁定賽程：<strong style="color:var(--emerald);">' + E.esc(f.home_team + " vs " + f.away_team) + " (" + E.esc(f.match_date) + ")</strong> — " + actionTxt;
    } else if (state.currentMatch) {
      el.innerHTML = '📥 目前焦點賽事：<strong style="color:var(--cyan);">' + E.esc(state.currentMatch.homeTeam + " vs " + state.currentMatch.awayTeam) + "</strong> — 貼上新 JSON 會即時更新儀表板，並自動配對覆寫對應賽程快取！";
    } else {
      el.textContent = "貼上純 JSON 即刻載入預測儀表板並覆寫同步至雲端／本機快取";
    }
  }

  // -------------------------------------------------------------------------
  // Prefilled HKJC Odds & Prompt Preview
  // -------------------------------------------------------------------------
  function getPrefilledHkjcOdds() {
    var ahLineRaw = ($("promptHkjcAhLine").value || "").trim();
    var ahHome = E.safeNum($("promptHkjcAhHome").value, null);
    var ahAway = E.safeNum($("promptHkjcAhAway").value, null);
    var ouLineRaw = ($("promptHkjcOuLine").value || "").trim();
    var ouOver = E.safeNum($("promptHkjcOuOver").value, null);
    var ouUnder = E.safeNum($("promptHkjcOuUnder").value, null);
    var x1 = E.safeNum($("promptHkjc1x2H").value, null);
    var xD = E.safeNum($("promptHkjc1x2D").value, null);
    var x2 = E.safeNum($("promptHkjc1x2A").value, null);
    var htAhLineRaw = ($("promptHkjcHtAhLine").value || "").trim();
    var htAhHome = E.safeNum($("promptHkjcHtAhHome").value, null);
    var htAhAway = E.safeNum($("promptHkjcHtAhAway").value, null);
    var htOuLineRaw = ($("promptHkjcHtOuLine").value || "").trim();
    var htOuOver = E.safeNum($("promptHkjcHtOuOver").value, null);
    var htOuUnder = E.safeNum($("promptHkjcHtOuUnder").value, null);

    var hasFtAh = !!(ahLineRaw || ahHome || ahAway);
    var hasFtOu = !!(ouLineRaw || ouOver || ouUnder);
    var has1x2 = !!(x1 || xD || x2);
    var hasHtAh = !!(htAhLineRaw || htAhHome || htAhAway);
    var hasHtOu = !!(htOuLineRaw || htOuOver || htOuUnder);

    return {
      ahLineRaw: ahLineRaw, ahLine: E.parseLineInput(ahLineRaw), ahHome: ahHome, ahAway: ahAway,
      ouLineRaw: ouLineRaw, ouLine: E.parseLineInput(ouLineRaw), ouOver: ouOver, ouUnder: ouUnder,
      homeWin: x1, draw: xD, awayWin: x2,
      htAhLineRaw: htAhLineRaw, htAhLine: E.parseLineInput(htAhLineRaw), htAhHome: htAhHome, htAhAway: htAhAway,
      htOuLineRaw: htOuLineRaw, htOuLine: E.parseLineInput(htOuLineRaw), htOuOver: htOuOver, htOuUnder: htOuUnder,
      hasFtAh: hasFtAh, hasFtOu: hasFtOu, has1x2: has1x2, hasHtAh: hasHtAh, hasHtOu: hasHtOu,
      hasAnyCore: hasFtAh || hasFtOu || hasHtAh || hasHtOu
    };
  }

  function updatePromptPreview() {
    var p = getPrefilledHkjcOdds();
    $("promptAhLinePreview").textContent = p.ahLine !== null ? ("主隊 " + E.formatAhLabel(p.ahLine)) : "";
    $("promptOuLinePreview").textContent = p.ouLine !== null ? (p.ouLine + " 球線") : "";

    var parts = [];
    if (p.hasFtAh) parts.push("讓球 [" + (p.ahLineRaw || "--") + "] " + (p.ahHome ? p.ahHome.toFixed(2) : "--") + "/" + (p.ahAway ? p.ahAway.toFixed(2) : "--"));
    if (p.hasFtOu) parts.push("大細 [" + (p.ouLineRaw || "--") + "] " + (p.ouOver ? p.ouOver.toFixed(2) : "--") + "/" + (p.ouUnder ? p.ouUnder.toFixed(2) : "--"));
    if (p.has1x2) parts.push("1X2 " + (p.homeWin ? p.homeWin.toFixed(2) : "--") + "/" + (p.draw ? p.draw.toFixed(2) : "--") + "/" + (p.awayWin ? p.awayWin.toFixed(2) : "--"));

    var el = $("promptPreviewHint");
    if (parts.length) el.innerHTML = '<span style="color:var(--emerald);font-weight:800;">✅ 馬會實盤預覽：</span>' + E.esc(parts.join(" ｜ "));
    else el.textContent = "📡 即時預覽：尚未輸入馬會賠率";
  }

  function setHkjcSourceBadge(mode) {
    state.hkjcOddsSource = mode || "external";
    var badge = $("hkjcOddsSourceBadge");
    if (mode === "prefilled") { badge.textContent = "✅ 已套用預填馬會實盤"; badge.className = "pill pill-emerald"; }
    else if (mode === "json_hkjc") { badge.textContent = "✅ 已載入馬會實盤"; badge.className = "pill pill-cyan"; }
    else if (mode === "manual") { badge.textContent = "✏️ 已手動修改馬會實盤"; badge.className = "pill pill-amber"; }
    else { badge.textContent = "ℹ️ 暫以外圍基準盤作參考"; badge.className = "pill"; }
  }

  function applyPrefilledToDashboardInputs(p) {
    if (p.ahLineRaw) $("inAhLine").value = p.ahLineRaw;
    if (p.ahHome != null) $("inAhHomeOdds").value = String(p.ahHome);
    if (p.ahAway != null) $("inAhAwayOdds").value = String(p.ahAway);
    if (p.ouLineRaw) $("inOuLine").value = p.ouLineRaw;
    if (p.ouOver != null) $("inOuOverOdds").value = String(p.ouOver);
    if (p.ouUnder != null) $("inOuUnderOdds").value = String(p.ouUnder);
    if (p.htAhLineRaw) $("inHtAhLine").value = p.htAhLineRaw;
    if (p.htAhHome != null) $("inHtAhHomeOdds").value = String(p.htAhHome);
    if (p.htAhAway != null) $("inHtAhAwayOdds").value = String(p.htAhAway);
    if (p.htOuLineRaw) $("inHtOuLine").value = p.htOuLineRaw;
    if (p.htOuOver != null) $("inHtOuOverOdds").value = String(p.htOuOver);
    if (p.htOuUnder != null) $("inHtOuUnderOdds").value = String(p.htOuUnder);
  }

  function syncPrefilledToDashboard() {
    var p = getPrefilledHkjcOdds();
    if (!p.hasAnyCore) { showToast("⚠️ 請先填入至少一組馬會讓球或大小球賠率！", true); return; }
    applyPrefilledToDashboardInputs(p);
    setHkjcSourceBadge("prefilled");
    recalculate();
    showToast("✅ 已同步預填馬會賠率並即時重算！", false);
  }

  function clearPrefilledHkjc() {
    clearPrefilledHkjcSilent();
    updatePromptPreview();
    showToast("🧹 已清空所有預填馬會賠率。", false);
  }

  // -------------------------------------------------------------------------
  // Engine Parameter Reader & Main Calculation Loop
  // -------------------------------------------------------------------------
  function readAllParamsFromUI() {
    var m = state.currentMatch || {};
    var hFallbackF = E.safeNum(m.home && m.home.xgFor, 1.40);
    var hFallbackA = E.safeNum(m.home && m.home.xgAgainst, 1.25);
    var aFallbackF = E.safeNum(m.away && m.away.xgFor, 1.25);
    var aFallbackA = E.safeNum(m.away && m.away.xgAgainst, 1.30);

    return {
      bankroll: Math.max(100, E.safeNum($("inBankroll").value, 10000)),
      kellyFrac: E.safeNum($("inKellyFrac").value, 0.25),
      anchorWeightPct: E.safeNum($("inAnchorWeight").value, 30),
      npxg: {
        homeF: Math.max(0.1, E.safeNum($("inHomeNpxgF").value, hFallbackF)),
        homeA: Math.max(0.1, E.safeNum($("inHomeNpxgA").value, hFallbackA)),
        awayF: Math.max(0.1, E.safeNum($("inAwayNpxgF").value, aFallbackF)),
        awayA: Math.max(0.1, E.safeNum($("inAwayNpxgA").value, aFallbackA)),
        homePenF: Math.max(0, E.safeNum($("inHomePenF") && $("inHomePenF").value, 0)),
        homePenA: Math.max(0, E.safeNum($("inHomePenA") && $("inHomePenA").value, 0)),
        awayPenF: Math.max(0, E.safeNum($("inAwayPenF") && $("inAwayPenF").value, 0)),
        awayPenA: Math.max(0, E.safeNum($("inAwayPenA") && $("inAwayPenA").value, 0)),
        penXgWeight: E.safeNum($("inPenXgWeight") && $("inPenXgWeight").value, 0.5),
        blendMode: $("inNpxgBlendMode").value || "blend_65_35"
      },
      peerConfig: {
        peerWeightPct: E.safeNum($("inPeerTierWeight").value, 35),
        h2hMaxWeightPct: E.safeNum($("inH2hMaxWeight").value, 10),
        normalLineupOnly: $("ctxPeerNormalLineup").checked,
        favBusBreak: $("ctxFavBusBreak").value || "medium",
        dogStance: $("ctxDogTacticalStance").value || "counter_threat"
      },
      oddsUI: {
        strengthTeam: $("ctxStrengthTeam").value || "even",
        hotTeam: $("ctxHotTeam").value || "none",
        linePattern: $("ctxLinePattern").value || "static",
        heatOutcome: $("ctxHeatOutcome").value || "auto",
        euroAsiaCompare: $("ctxEuroAsiaCompare").value || "auto"
      },
      contextFactors: {
        homeGk: $("ctxHomeGk").value || "normal",
        awayGk: $("ctxAwayGk").value || "normal",
        homeLookahead: $("ctxHomeLookahead").checked,
        awayLookahead: $("ctxAwayLookahead").checked,
        homeHeavyLegs: $("ctxHomeHeavyLegs").checked,
        awayHeavyLegs: $("ctxAwayHeavyLegs").checked,
        weather: $("ctxWeather").value || "normal",
        relocatedHome: $("ctxRelocatedHome").checked,
        homeZeroDm: $("ctxHomeZeroDm").checked,
        awayZeroDm: $("ctxAwayZeroDm").checked,
        highCardRisk: $("ctxHighCardRisk").checked
      },
      hkjc: readCurrentHkjcPayload()
    };
  }

  function recalculate() {
    if (!state.currentMatch) return;
    var m = state.currentMatch;
    var params = readAllParamsFromUI();
    var c = E.runFullPrediction(m, params);
    state.lastCalc = c;

    if (!state.selectedScore) {
      state.selectedScore = { h: c.predictedScore.h, a: c.predictedScore.a };
    }

    updateBadgesAndPreviews(m, params, c);
    renderSidebarAndTopbar(m, c);
    renderHeroPrediction(m, c);
    renderScoreMatrixAndTop9(m, c);
    renderScoreInspector(m, c, state.selectedScore.h, state.selectedScore.a);
    renderGoalDistAndHtFt(m, c);
    renderVerdictSection(m, c);
    renderLiveDock(m, c);
    renderAnalyticsTables(m, c);
    renderDeepTabs(m, params, c);
    renderStudioAbsentList(m);
  }

  function updateBadgesAndPreviews(m, params, c) {
    var npU = c.lam.npxgUsed || {};
    var pW = E.safeNum(npU.penXgWeight, 0.5);
    $("npxgHomePens").textContent = "🎯 獲 " + E.safeNum(npU.homePenF, 0) + " / 失 " + E.safeNum(npU.homePenA, 0) + (pW > 0 ? (" (+" + E.safeNum(npU.hPenAddF, 0).toFixed(2) + "/+" + E.safeNum(npU.hPenAddA, 0).toFixed(2) + ")") : "");
    $("npxgAwayPens").textContent = "🎯 獲 " + E.safeNum(npU.awayPenF, 0) + " / 失 " + E.safeNum(npU.awayPenA, 0) + (pW > 0 ? (" (+" + E.safeNum(npU.aPenAddF, 0).toFixed(2) + "/+" + E.safeNum(npU.aPenAddA, 0).toFixed(2) + ")") : "");
    if ($("npxgStatusPill")) {
      $("npxgStatusPill").textContent = pW > 0
        ? ("✅ 近10場 npxG ＋ 十二碼 " + pW.toFixed(2) + " 折算")
        : "🚫 純非十二碼 npxG (0.00)";
    }
    var hMetaSrc = E.getTeamNpxgMeta(m.home, 1.4, 1.25), aMetaSrc = E.getTeamNpxgMeta(m.away, 1.25, 1.3);
    $("npxgSourceNote").innerHTML =
      "<span>📌 數據來源：" + E.esc(hMetaSrc.source || aMetaSrc.source || "模型基準 xG") + "</span>" +
      '<span class="mono" style="color:var(--emerald);font-weight:700;">有效折算 xG：主 ' + E.safeNum(npU.effHomeF, npU.homeF).toFixed(2) + "/" + E.safeNum(npU.effHomeA, npU.homeA).toFixed(2) + " ｜ 客 " + E.safeNum(npU.effAwayF, npU.awayF).toFixed(2) + "/" + E.safeNum(npU.effAwayA, npU.awayA).toFixed(2) + "</span>";

    var pt = params.peerConfig;
    $("peerTierWeightLabel").textContent = pt.peerWeightPct + "%";
    $("h2hMaxWeightLabel").textContent = pt.h2hMaxWeightPct + "%";
    var peerBadge = $("peerTierStatusBadge");
    if (pt.peerWeightPct === 0) { peerBadge.textContent = "⚪ 同級加權已關閉"; peerBadge.className = "pill"; }
    else if (!pt.normalLineupOnly) { peerBadge.textContent = "⚠️ 未核實正選：折半 (" + Math.round(pt.peerWeightPct * 0.5) + "%)"; peerBadge.className = "pill pill-amber"; }
    else { peerBadge.textContent = "✅ 同級正選高權重 (" + pt.peerWeightPct + "%)"; peerBadge.className = "pill pill-violet"; }

    $("h2hDecaySummaryBadge").textContent = "⏳ " + c.lam.decayedH2H.summaryText;

    var hk = params.hkjc;
    $("ftAhPreview").textContent = hk.ahLine !== null ? ("主隊 " + E.formatAhLabel(hk.ahLine)) : "";
    $("ftOuPreview").textContent = hk.ouLine !== null ? (hk.ouLine + " 球線") : "";
    $("htAhPreview").textContent = hk.htAhLine !== null ? ("半主 " + E.formatAhLabel(hk.htAhLine)) : "";
    $("htOuPreview").textContent = hk.htOuLine !== null ? ("半場 " + hk.htOuLine + " 球") : "";

    var mech = c.oddsMech;
    $("fourElementMiniHint").textContent = mech.fourElemMsg;
    var ob = $("oddsEngineStatusBadge");
    if (mech.finalSide === "home") { ob.textContent = "🧭 指向：撐 " + m.homeTeam; ob.className = "pill pill-cyan"; }
    else if (mech.finalSide === "away") { ob.textContent = "🧭 指向：撐 " + m.awayTeam; ob.className = "pill pill-emerald"; }
    else if (mech.isMidWater || mech.effectiveHeat === "mid_water_danger") { ob.textContent = "⚠️ 中水危險僵局"; ob.className = "pill pill-rose"; }
    else { ob.textContent = "⚖️ 盤口均衡"; ob.className = "pill"; }

    var ep = $("euroAsiaQuickPill");
    if (mech.euroConv && mech.euroConv.available) {
      ep.textContent = "歐平折算 " + (mech.euroConv.impliedAhLine > 0 ? "+" + mech.euroConv.impliedAhLine : mech.euroConv.impliedAhLine) + " (" + mech.euroConv.impliedHomeWater.toFixed(2) + "/" + mech.euroConv.impliedAwayWater.toFixed(2) + ")";
    } else {
      ep.textContent = "歐亞折算：待提供終賠 1X2";
    }
  }

  function renderSidebarAndTopbar(m, c) {
    var title = m.homeTeam + " VS " + m.awayTeam;
    $("sideMatchTeams").textContent = title;
    $("sideMatchMeta").textContent = (m.league || "") + (m.matchDate ? (" · " + m.matchDate) : "");
    $("sideMiniScore").textContent = c.predictedScore.label + " (" + (c.predictedScore.p * 100).toFixed(1) + "%)";
    $("sideMiniConf").textContent = "★ " + c.verdict.confidence.score + "/100";

    if (state.activeView !== "lobby") {
      $("topMatchName").textContent = title;
      $("topMatchSub").textContent = (m.league || "足球賽事") + " ｜ " + (m.matchDate || "") + " ｜ 最熱波膽 " + c.predictedScore.label;
    }
  }

  function renderHeroPrediction(m, c) {
    $("heroLeague").textContent = m.league || "足球賽事";
    $("heroDate").textContent = m.matchDate || "--";
    $("heroExtSource").textContent = "外圍：" + ((m.externalOdds && m.externalOdds.source) || "未註明");
    var heroTagList = (m.leagueProfile && Array.isArray(m.leagueProfile.tags)) ? m.leagueProfile.tags : [];
    $("heroTags").innerHTML = heroTagList.map(function (t) {
      return '<span class="pill" style="font-size:10.5px;">' + E.esc(t) + "</span>";
    }).join("");

    $("heroHomeCrest").textContent = E.getTeamInitials(m.homeTeam, m.homeEnglishName);
    $("heroHomeName").textContent = m.homeTeam || "主隊";
    $("heroHomeRank").textContent = (m.home && m.home.rank) || "--";
    $("heroHomeLam").textContent = c.lam.lambdaH.toFixed(2);

    $("heroAwayCrest").textContent = E.getTeamInitials(m.awayTeam, m.awayEnglishName);
    $("heroAwayName").textContent = m.awayTeam || "客隊";
    $("heroAwayRank").textContent = (m.away && m.away.rank) || "--";
    $("heroAwayLam").textContent = c.lam.lambdaA.toFixed(2);

    $("heroPredScore").textContent = c.predictedScore.h + " - " + c.predictedScore.a;
    $("heroPredProb").textContent = "出現機率 " + (c.predictedScore.p * 100).toFixed(1) + "% · 公平賠 @" + (1 / Math.max(0.005, c.predictedScore.p)).toFixed(2);
    $("heroXgScore").textContent = "預期總入球 " + (c.lam.lambdaH + c.lam.lambdaA).toFixed(2) + " 球（" + c.lam.lambdaH.toFixed(2) + " : " + c.lam.lambdaA.toFixed(2) + "）";
    var topHt = c.htScores[0];
    $("heroHtScoreHint").textContent = "上半場最熱 " + (topHt ? (topHt.label + " (" + (topHt.p * 100).toFixed(0) + "%)") : "--") + " · 1H λ " + c.lam.htLambdaH.toFixed(2) + ":" + c.lam.htLambdaA.toFixed(2);

    var phPct = (c.pH * 100).toFixed(1), pdPct = (c.pD * 100).toFixed(1), paPct = (c.pA * 100).toFixed(1);
    $("heroProbH").textContent = phPct + "%";
    $("heroProbD").textContent = pdPct + "%";
    $("heroProbA").textContent = paPct + "%";
    $("heroFairH").textContent = "公平賠 " + (1 / Math.max(0.01, c.pH)).toFixed(2);
    $("heroFairD").textContent = "公平賠 " + (1 / Math.max(0.01, c.pD)).toFixed(2);
    $("heroFairA").textContent = "公平賠 " + (1 / Math.max(0.01, c.pA)).toFixed(2);
    $("heroBarH").style.width = phPct + "%";
    $("heroBarD").style.width = pdPct + "%";
    $("heroBarA").style.width = paPct + "%";

    var ex = m.externalOdds || {};
    if (c.lam.extDevig) {
      $("heroExtDevigNote").textContent = "外圍尖莊去水勝率：" + (c.lam.extDevig.pH * 100).toFixed(1) + "% / " + (c.lam.extDevig.pD * 100).toFixed(1) + "% / " + (c.lam.extDevig.pA * 100).toFixed(1) + "%（賠率 " + E.safeNum(ex.homeWin, 0).toFixed(2) + " / " + E.safeNum(ex.draw, 0).toFixed(2) + " / " + E.safeNum(ex.awayWin, 0).toFixed(2) + "）";
    } else {
      $("heroExtDevigNote").textContent = "外圍尖莊 1X2：未提供";
    }
    $("heroMatchScript").textContent = c.matchScript;
  }

  function renderScoreMatrixAndTop9(m, c) {
    var maxP = Math.max(0.05, c.predictedScore.p);
    var sel = state.selectedScore || { h: c.predictedScore.h, a: c.predictedScore.a };

    var html = '<table class="score-matrix-table"><thead><tr><th style="width:52px;font-size:10px;">主 \\ 客</th>';
    for (var col = 0; col <= 5; col++) html += '<th class="mono" style="color:var(--rose);">' + col + " 球</th>";
    html += "</tr></thead><tbody>";

    for (var i = 0; i <= 5; i++) {
      html += '<tr><th class="mono" style="color:var(--cyan);">' + i + " 球</th>";
      for (var j = 0; j <= 5; j++) {
        var p = c.ftMat[i][j];
        var ratio = Math.min(1, p / maxP);
        var bg = i > j ? "rgba(56,189,248," + (0.06 + ratio * 0.42).toFixed(3) + ")" : (i === j ? "rgba(245,158,11," + (0.06 + ratio * 0.42).toFixed(3) + ")" : "rgba(251,113,133," + (0.06 + ratio * 0.42).toFixed(3) + ")");
        var isTop = (i === c.predictedScore.h && j === c.predictedScore.a);
        var isSel = (i === sel.h && j === sel.a);
        html += '<td class="matrix-cell' + (isTop ? " top-pick" : "") + (isSel ? " selected" : "") + '" style="background:' + bg + ';" onclick="AppUI.selectScore(' + i + ',' + j + ')">' +
          '<div class="matrix-score mono">' + i + "-" + j + '</div><div class="matrix-pct mono">' + (p * 100).toFixed(1) + "%</div></td>";
      }
      html += "</tr>";
    }
    html += "</tbody></table>";
    $("scoreMatrixContainer").innerHTML = html;

    $("scoreTop9Container").innerHTML = '<div class="top9-grid">' + c.topScores.map(function (s, idx) {
      var cls = "top9-item" + (idx === 0 ? " rank-1" : (idx < 3 ? " rank-top3" : ""));
      return '<div class="' + cls + '" onclick="AppUI.selectScore(' + s.h + ',' + s.a + ')">' +
        '<div style="font-size:10px;color:var(--text-muted);font-weight:700;">#' + (idx + 1) + "</div>" +
        '<div class="mono" style="font-size:20px;font-weight:900;color:#fff;margin:2px 0;">' + s.label + "</div>" +
        '<div class="mono" style="font-size:12.5px;font-weight:800;color:var(--emerald);">' + (s.p * 100).toFixed(1) + "%</div>" +
        '<div class="mono" style="font-size:10.5px;color:var(--text-dim);">公平賠 @' + (1 / Math.max(0.005, s.p)).toFixed(1) + "</div></div>";
    }).join("") + "</div>";
  }

  function selectScore(h, a) {
    state.selectedScore = { h: h, a: a };
    if (!state.currentMatch || !state.lastCalc) return;
    renderScoreMatrixAndTop9(state.currentMatch, state.lastCalc);
    renderScoreInspector(state.currentMatch, state.lastCalc, h, a);
  }

  function renderScoreInspector(m, c, h, a) {
    var p = (c.ftMat[h] && c.ftMat[h][a]) || 0;
    var fair = p > 0.001 ? (1 / p).toFixed(1) : ">999";
    var settle = E.evaluateScoreSettlement(h, a, c.ahLine, c.ouLine, m.homeTeam, m.awayTeam);
    var badges = [];
    if (settle.ahHome && c.ahLine != null) {
      var hl = c.ahLine > 0 ? "+" + c.ahLine : "" + c.ahLine;
      var al = -c.ahLine > 0 ? "+" + (-c.ahLine) : "" + (-c.ahLine);
      badges.push('<span class="pill ' + settle.ahHome.cls + '">主(' + hl + ") " + settle.ahHome.text + "</span>");
      badges.push('<span class="pill ' + settle.ahAway.cls + '">客(' + al + ") " + settle.ahAway.text + "</span>");
    }
    if (settle.ouOver && c.ouLine != null) {
      badges.push('<span class="pill ' + settle.ouOver.cls + '">大' + c.ouLine + " " + settle.ouOver.text + "</span>");
      badges.push('<span class="pill ' + settle.ouUnder.cls + '">細' + c.ouLine + " " + settle.ouUnder.text + "</span>");
    }
    $("scoreInspector").innerHTML =
      '<div><strong class="mono" style="color:#fff;font-size:14px;">波膽 ' + h + "-" + a + '</strong> <span style="color:var(--cyan);font-weight:700;">(' + E.esc(settle.resultText) + " · 總 " + settle.totalGoals + ' 球)</span> <span class="mono" style="color:var(--emerald);font-weight:800;margin-left:6px;">' + (p * 100).toFixed(2) + '%</span> <span class="mono" style="color:var(--text-muted);font-size:11px;">(@' + fair + ")</span></div>" +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;">' + (badges.length ? badges.join("") : '<span style="color:var(--text-dim);font-size:11px;">填入盤口即可模擬結算</span>') + "</div>";
  }

  function renderGoalDistAndHtFt(m, c) {
    var maxBucket = Math.max.apply(null, c.goalDist.map(function (b) { return b.p; }).concat([0.1]));
    $("goalDistContainer").innerHTML = c.goalDist.map(function (b) {
      return '<div class="goal-bar-row"><span class="mono" style="font-weight:700;color:var(--text-secondary);">' + b.label + '</span><div class="goal-bar-track"><div class="goal-bar-fill" style="width:' + ((b.p / maxBucket) * 100).toFixed(1) + '%;"></div></div><span class="mono text-right" style="font-weight:800;color:#fff;">' + (b.p * 100).toFixed(1) + "%</span></div>";
    }).join("");

    $("keyMarketsSummary").innerHTML =
      '<div class="card-subtle" style="padding:9px 11px;"><div style="font-size:10.5px;color:var(--text-muted);">雙方入球 (BTTS)</div><div class="mono" style="font-weight:800;color:#fff;margin-top:2px;">' + (c.pBtts * 100).toFixed(1) + "% / " + ((1 - c.pBtts) * 100).toFixed(1) + "%</div></div>" +
      '<div class="card-subtle" style="padding:9px 11px;"><div style="font-size:10.5px;color:var(--text-muted);">大 2.5 / 細 2.5</div><div class="mono" style="font-weight:800;color:var(--emerald);margin-top:2px;">' + (c.pO25 * 100).toFixed(1) + "% / " + ((1 - c.pO25) * 100).toFixed(1) + "%</div></div>" +
      '<div class="card-subtle" style="padding:9px 11px;"><div style="font-size:10.5px;color:var(--text-muted);">雙勝彩 1X / X2</div><div class="mono" style="font-weight:800;color:var(--cyan);margin-top:2px;">' + (c.doubleChance.p1X * 100).toFixed(1) + "% / " + (c.doubleChance.pX2 * 100).toFixed(1) + "%</div></div>" +
      '<div class="card-subtle" style="padding:9px 11px;"><div style="font-size:10.5px;color:var(--text-muted);">主零封 / 客零封</div><div class="mono" style="font-weight:800;color:var(--amber);margin-top:2px;">' + (c.pCsH * 100).toFixed(1) + "% / " + (c.pCsA * 100).toFixed(1) + "%</div></div>";

    $("htSummaryBadge").textContent = "半大0.5 " + (c.htO05 * 100).toFixed(0) + "% · 半細1.5 " + ((1 - c.htO15) * 100).toFixed(0) + "%";
    var top2Codes = c.htFt.sorted.slice(0, 2).map(function (x) { return x.code; });
    $("htFtGridContainer").innerHTML = c.htFt.items.map(function (item) {
      var isHot = top2Codes.indexOf(item.code) !== -1;
      return '<div class="htft-cell' + (isHot ? " hot" : "") + '"><div style="font-size:11px;font-weight:700;color:' + (isHot ? "var(--violet)" : "var(--text-muted)") + ';">' + item.label + '</div><div class="mono" style="font-size:14px;font-weight:900;color:#fff;margin-top:2px;">' + (item.p * 100).toFixed(1) + '%</div><div class="mono" style="font-size:10px;color:var(--text-dim);">@' + (1 / Math.max(0.005, item.p)).toFixed(1) + "</div></div>";
    }).join("");
  }

  function renderVerdictSection(m, c) {
    var d = c.verdict;
    var conf = d.confidence;
    var shellCls = d.status === "bet-strong" ? "verdict-strong" : (d.status === "bet-cautious" ? "verdict-cautious" : "verdict-nobet");
    var titleCol = d.status === "bet-strong" ? "var(--emerald)" : (d.status === "bet-cautious" ? "var(--amber)" : "var(--rose)");
    var circ = 2 * Math.PI * 29;
    var dashOffset = circ * (1 - conf.score / 100);

    var gaugeHtml =
      '<div class="confidence-gauge-card">' +
        '<div class="gauge-svg-wrap"><svg width="72" height="72" viewBox="0 0 72 72"><circle cx="36" cy="36" r="29" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="6"></circle><circle cx="36" cy="36" r="29" fill="none" stroke="' + conf.strokeColor + '" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + dashOffset.toFixed(1) + '" transform="rotate(-90 36 36)"></circle></svg>' +
        '<div class="gauge-center-text"><span class="gauge-num mono">' + conf.score + '</span><span class="gauge-grade" style="color:' + conf.strokeColor + ';">' + E.esc(conf.grade) + " 級</span></div></div>" +
        '<div style="display:flex;flex-direction:column;gap:3px;"><div style="font-size:10.5px;font-weight:800;color:var(--text-muted);">CONFIDENCE INDEX 信心指數</div><div style="font-size:14px;font-weight:900;color:#fff;">' + E.esc(conf.tierLabel) + ' <span style="color:var(--amber);">' + conf.stars + '</span></div><div style="font-size:11px;color:var(--text-secondary);">建議：<strong>' + E.esc(conf.stakeGuide) + '</strong></div><div style="font-size:10.5px;color:var(--text-dim);">' + E.esc(conf.breakdown) + "</div></div>" +
      "</div>";

    function renderTrackCard(title, cand, evalObj, audit, isWinner, pickDesc, extraTag) {
      if (!cand) return '<div class="track-card"><strong style="font-size:12.5px;color:#fff;">' + title + '</strong><div style="font-size:12px;color:var(--text-dim);">尚未填入盤口</div></div>';
      var cls = "track-card" + (isWinner ? " winner" : (!evalObj.playable ? " blocked" : ""));
      var badge = isWinner ? '<span class="pill pill-emerald" style="font-size:10px;">🏆 本場最優</span>' : (!evalObj.playable ? '<span class="pill pill-rose" style="font-size:10px;">❌ 避坑</span>' : '<span class="pill" style="font-size:10px;">次選參考</span>');
      var barCol = evalObj.score >= 68 ? "#10b981" : (evalObj.score >= 56 ? "#f59e0b" : "#fb7185");
      var evStr = cand.ev !== null ? ((cand.ev >= 0 ? "+" : "") + (cand.ev * 100).toFixed(1) + "%") : "待填馬會賠率";
      var evCol = cand.ev === null ? "var(--text-muted)" : (cand.ev > 0 ? "var(--emerald)" : "var(--rose)");
      var uncCol = audit.uncertainty >= 45 ? "var(--rose)" : (audit.uncertainty >= 25 ? "var(--amber)" : "var(--emerald)");

      var winSubTxt = cand.quarterRuleMode === "half_win_as_win"
        ? (" (全贏" + (cand.pFullWin * 100).toFixed(0) + "%+贏半" + (cand.pHalfWin * 100).toFixed(0) + "%)")
        : (cand.quarterRuleMode === "half_loss_as_loss"
          ? (" (輸半" + (cand.pHalfLoss * 100).toFixed(0) + "%當輸)")
          : (" (全贏" + (cand.pFullWin * 100).toFixed(0) + "%)"));

      return '<div class="' + cls + '">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><strong style="font-size:12.5px;color:#fff;">' + title + "</strong>" + badge + "</div>" +
        '<div><div style="font-size:15px;font-weight:900;color:var(--cyan);">' + E.esc(pickDesc) + "</div>" + (extraTag ? '<div style="font-size:10.5px;color:var(--violet);margin-top:2px;">' + E.esc(extraTag) + "</div>" : "") + "</div>" +
        '<div style="display:flex;flex-direction:column;gap:5px;padding-top:8px;border-top:1px solid var(--border-subtle);">' +
          '<div class="stat-kv"><span class="k">有效勝率</span><span class="v mono">' + (cand.effWinRate * 100).toFixed(1) + "%" + winSubTxt + "</span></div>" +
          '<div class="stat-kv"><span class="k">公平賠 vs 馬會</span><span class="v mono">' + cand.fairOdds.toFixed(2) + " vs " + (cand.odds ? cand.odds.toFixed(2) : "未填") + "</span></div>" +
          '<div class="stat-kv"><span class="k">EV% ／ 凱利</span><span class="v mono" style="color:' + evCol + ';">' + evStr + (cand.kellyStake > 0 ? (" · $" + Math.round(cand.kellyStake)) : "") + "</span></div>" +
          '<div class="stat-kv"><span class="k">不確定性</span><span class="v mono" style="color:' + uncCol + ';">' + audit.uncertainty + " 分</span></div>" +
        "</div>" +
        '<div><div class="stat-kv" style="margin-bottom:4px;"><span class="k" style="font-size:10.5px;">綜合評分</span><strong class="mono" style="font-size:11.5px;color:#fff;">' + evalObj.score + " / 100</strong></div><div class=\"progress-bar\"><div class=\"progress-fill\" style=\"width:" + evalObj.score + "%;background:" + barCol + ';"></div></div></div>' +
        '<div style="display:flex;flex-direction:column;gap:5px;">' +
          audit.contradictions.map(function (x) { return '<div class="audit-pill audit-err"><span>🚫</span><span>' + E.esc(x) + "</span></div>"; }).join("") +
          audit.cons.map(function (x) { return '<div class="audit-pill audit-con"><span>⚠️</span><span>' + E.esc(x) + "</span></div>"; }).join("") +
          audit.pros.map(function (x) { return '<div class="audit-pill audit-pro"><span>✅</span><span>' + E.esc(x) + "</span></div>"; }).join("") +
        "</div></div>";
    }

    var ahDesc = d.bestAH ? ((d.bestAH.side === "home" ? m.homeTeam : m.awayTeam) + " (" + (d.bestAH.side === "home" ? (c.ahLine > 0 ? "+" + c.ahLine : c.ahLine) : (-c.ahLine > 0 ? "+" + (-c.ahLine) : -c.ahLine)) + ")") : "—";
    var ouDesc = d.bestOU ? ((d.bestOU.side === "over" ? "大 " : "細 ") + c.ouLine + " 球") : "—";
    var htDesc = d.bestHT ? d.htLabel.replace(/^半場(讓球|大小球)：/, "") : "—";
    var htExtra = d.htIsReferenceOnly ? "（自動參考線，請填入馬會半場賠率計準 EV）" : "";
    var mech = d.oddsMech;
    var devilsHtml = mech
      ? '<div class="card-subtle" style="border-color:' + (mech.counterRefuted ? "var(--emerald-border)" : "var(--fuchsia-border)") + ';display:flex;flex-direction:column;gap:6px;"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;"><strong style="font-size:12.5px;color:var(--fuchsia);">🔄 落注前強制換位思考</strong><span class="pill ' + (mech.counterRefuted ? "pill-emerald" : "pill-amber") + '" style="font-size:10.5px;">' + (mech.counterRefuted ? "✅ 已成功駁倒對立面" : "⚠️ 審慎確認對立面") + '</span></div><div style="font-size:12px;color:var(--text-primary);">' + E.esc(mech.devilsAdvocate) + '</div><div style="font-size:11.5px;color:#a7f3d0;">💡 ' + E.esc(mech.counterConclusion) + "</div></div>"
      : "";
    var warnHtml = d.globalWarnings.length ? '<div style="display:flex;flex-direction:column;gap:6px;">' + d.globalWarnings.map(function (w) { return '<div class="audit-pill audit-con"><span>⚡</span><span>' + E.esc(w) + "</span></div>"; }).join("") + "</div>" : "";

    $("verdictContainer").innerHTML =
      '<div class="verdict-shell ' + shellCls + '"><div class="verdict-top-grid"><div style="flex:1;min-width:240px;"><div style="font-size:18px;font-weight:900;color:' + titleCol + ';">' + E.esc(d.headline) + '</div><p style="font-size:13px;color:var(--text-secondary);margin:6px 0 0;line-height:1.6;">' + E.esc(d.reasoning) + "</p></div>" + gaugeHtml + '</div><div class="grid-3">' +
        renderTrackCard("🎯 全場讓球 (FT AH)", d.bestAH, d.ahEval, d.ahAudit, d.winnerMarket === "ah", ahDesc, "") +
        renderTrackCard("⚽ 全場大小球 (FT O/U)", d.bestOU, d.ouEval, d.ouAudit, d.winnerMarket === "ou", ouDesc, "") +
        renderTrackCard("⏱️ 上半場賽道 (1st Half)", d.bestHT, d.htEval, d.htAudit, d.winnerMarket === "ht", htDesc, htExtra) +
      "</div>" + devilsHtml + warnHtml + "</div>";
  }

  function renderLiveDock(m, c) {
    $("dockTeams").textContent = m.homeTeam + " vs " + m.awayTeam;
    $("dockPredScore").textContent = c.predictedScore.label + " (" + (c.predictedScore.p * 100).toFixed(1) + "%)";
    $("dock1x2").textContent = (c.pH * 100).toFixed(0) + "% / " + (c.pD * 100).toFixed(0) + "% / " + (c.pA * 100).toFixed(0) + "%";
    $("dockLam").textContent = c.lam.lambdaH.toFixed(2) + " : " + c.lam.lambdaA.toFixed(2);
    $("dockConf").textContent = c.verdict.confidence.score + "/100 (" + c.verdict.confidence.grade + ")";
    var dv = $("dockVerdict");
    dv.textContent = c.verdict.headline;
    dv.className = "pill " + (c.verdict.status === "bet-strong" ? "pill-emerald" : (c.verdict.status === "bet-cautious" ? "pill-amber" : "pill-rose"));
  }

  function renderAnalyticsTables(m, c) {
    function mkFtRow(label, prob, fair, odds, ev, stake) {
      var evHtml = '<span style="color:var(--text-dim);">—</span>';
      if (ev !== null) {
        var col = ev >= 0.03 ? "var(--emerald)" : (ev > 0 ? "var(--amber)" : "var(--rose)");
        evHtml = '<strong class="mono" style="color:' + col + ';">' + (ev >= 0 ? "+" : "") + (ev * 100).toFixed(1) + "%</strong>";
      }
      return '<tr><td style="font-weight:700;color:#fff;">' + E.esc(label) + '</td><td class="text-right mono" style="color:#fff;">' + (prob * 100).toFixed(1) + '%</td><td class="text-right mono" style="color:var(--cyan);font-weight:700;">' + fair.toFixed(2) + '</td><td class="text-right mono">' + (odds ? odds.toFixed(2) : "—") + '</td><td class="text-right">' + evHtml + '</td><td class="text-right mono" style="color:var(--amber);font-weight:700;">' + (stake > 0 ? ("$" + Math.round(stake)) : "—") + "</td></tr>";
    }
    var ftRows = "";
    if (c.ahHome) {
      ftRows += mkFtRow("讓球主：" + m.homeTeam + " (" + (c.ahLine > 0 ? "+" + c.ahLine : c.ahLine) + ")", c.ahHome.effWinRate, c.ahHome.fairOdds, c.ahHome.odds, c.ahHome.ev, c.ahHome.kellyStake);
      ftRows += mkFtRow("讓球客：" + m.awayTeam + " (" + (-c.ahLine > 0 ? "+" + (-c.ahLine) : -c.ahLine) + ")", c.ahAway.effWinRate, c.ahAway.fairOdds, c.ahAway.odds, c.ahAway.ev, c.ahAway.kellyStake);
    }
    if (c.ouOver) {
      ftRows += mkFtRow("全場大 " + c.ouLine + " 球", c.ouOver.effWinRate, c.ouOver.fairOdds, c.ouOver.odds, c.ouOver.ev, c.ouOver.kellyStake);
      ftRows += mkFtRow("全場細 " + c.ouLine + " 球", c.ouUnder.effWinRate, c.ouUnder.fairOdds, c.ouUnder.odds, c.ouUnder.ev, c.ouUnder.kellyStake);
    }
    ftRows += mkFtRow("1X2 主勝 (" + m.homeTeam + ")", c.pH, 1 / Math.max(0.01, c.pH), null, null, 0);
    ftRows += mkFtRow("1X2 和波", c.pD, 1 / Math.max(0.01, c.pD), null, null, 0);
    ftRows += mkFtRow("1X2 客勝 (" + m.awayTeam + ")", c.pA, 1 / Math.max(0.01, c.pA), null, null, 0);
    $("fullTimeOddsBody").innerHTML = ftRows;

    function mkHtRow(label, probStr, fair, odds, ev) {
      var evHtml = '<span style="color:var(--text-dim);">—</span>';
      if (ev !== null) {
        var col = ev >= 0.03 ? "var(--emerald)" : (ev > 0 ? "var(--amber)" : "var(--rose)");
        evHtml = '<strong class="mono" style="color:' + col + ';">' + (ev >= 0 ? "+" : "") + (ev * 100).toFixed(1) + "%</strong>";
      }
      return '<tr><td style="font-weight:700;color:#fff;">' + E.esc(label) + '</td><td class="text-right mono" style="color:#fff;">' + probStr + '</td><td class="text-right mono" style="color:var(--violet);font-weight:700;">' + fair.toFixed(2) + '</td><td class="text-right mono">' + (odds ? odds.toFixed(2) : "—") + '</td><td class="text-right">' + evHtml + "</td></tr>";
    }
    var htRows = "";
    (c.htCandidates || []).forEach(function (hc) {
      var lbl = hc.type === "ah" ? ("半讓：" + (hc.side === "home" ? m.homeTeam : m.awayTeam) + " (" + (hc.side === "home" ? (hc.line > 0 ? "+" + hc.line : hc.line) : (-hc.line > 0 ? "+" + (-hc.line) : -hc.line)) + ")") : ("半場" + (hc.side === "over" ? "大 " : "細 ") + hc.line + " 球");
      htRows += mkHtRow(lbl, (hc.effWinRate * 100).toFixed(1) + "%", hc.fairOdds, hc.odds, hc.ev);
    });
    htRows += mkHtRow("半場主 / 和 / 客", (c.htH * 100).toFixed(0) + "% / " + (c.htD * 100).toFixed(0) + "% / " + (c.htA * 100).toFixed(0) + "%", 1 / Math.max(0.01, c.htH), null, null);
    htRows += mkHtRow("半場大 0.5 球", (c.htO05 * 100).toFixed(1) + "%", 1 / Math.max(0.01, c.htO05), null, null);
    htRows += mkHtRow("半場細 1.5 球", ((1 - c.htO15) * 100).toFixed(1) + "%", 1 / Math.max(0.01, 1 - c.htO15), null, null);
    $("halfTimeOddsBody").innerHTML = htRows;

    $("analyticsExtraStats").innerHTML =
      '<div class="card-subtle"><div style="font-size:11px;color:var(--text-muted);">最熱波膽 Top 3</div><div class="mono" style="font-weight:800;color:var(--emerald);margin-top:4px;">' + c.topScores.slice(0, 3).map(function (s) { return s.label + " (" + (s.p * 100).toFixed(1) + "%)"; }).join(" · ") + "</div></div>" +
      '<div class="card-subtle"><div style="font-size:11px;color:var(--text-muted);">半場比數 Top 3</div><div class="mono" style="font-weight:800;color:var(--violet);margin-top:4px;">' + c.htScores.map(function (s) { return s.label + " (" + (s.p * 100).toFixed(0) + "%)"; }).join(" · ") + "</div></div>" +
      '<div class="card-subtle"><div style="font-size:11px;color:var(--text-muted);">全場預期總入球</div><div class="mono" style="font-weight:800;color:var(--amber);margin-top:4px;">' + (c.lam.lambdaH + c.lam.lambdaA).toFixed(2) + " 球</div></div>" +
      '<div class="card-subtle"><div style="font-size:11px;color:var(--text-muted);">雙方入球 (BTTS)</div><div class="mono" style="font-weight:800;color:var(--cyan);margin-top:4px;">' + (c.pBtts * 100).toFixed(1) + "%</div></div>";
  }

  function renderCompareBar(label, leftVal, rightVal, maxVal, unit) {
    var lPct = Math.min(100, (E.safeNum(leftVal, 0) / Math.max(0.01, maxVal)) * 100);
    var rPct = Math.min(100, (E.safeNum(rightVal, 0) / Math.max(0.01, maxVal)) * 100);
    var u = unit || "";
    return '<div class="compare-row"><div class="compare-head"><span class="mono" style="color:var(--cyan);">' + (leftVal != null ? leftVal + u : "--") + '</span><span style="color:var(--text-muted);font-size:11px;">' + label + '</span><span class="mono" style="color:var(--rose);">' + (rightVal != null ? rightVal + u : "--") + '</span></div><div class="compare-track"><div class="compare-left-wrap"><div class="compare-left-fill" style="width:' + lPct + '%;"></div></div><div class="compare-right-wrap"><div class="compare-right-fill" style="width:' + rPct + '%;"></div></div></div></div>';
  }

  function renderDeepTabs(m, params, c) {
    var hvs = (m.home && m.home.venueSplit) || {}, avs = (m.away && m.away.venueSplit) || {};
    var haa = m.homeAdvantageAnalysis || {}, h1 = (m.home && m.home.firstHalf) || {}, a1 = (m.away && m.away.firstHalf) || {}, fha = m.firstHalfAnalysis || {};
    var h1Norm = E.normalizeFirstHalfPair(h1);
    var a1Norm = E.normalizeFirstHalfPair(a1);
    var h1GfDisp = h1Norm.valid ? h1Norm.gf.toFixed(2) : (h1.gf ?? "--");
    var h1GaDisp = h1Norm.valid ? h1Norm.ga.toFixed(2) : (h1.ga ?? "--");
    var a1GfDisp = a1Norm.valid ? a1Norm.gf.toFixed(2) : (a1.gf ?? "--");
    var a1GaDisp = a1Norm.valid ? a1Norm.ga.toFixed(2) : (a1.ga ?? "--");
    var hvF = hvs.npxgFor != null ? Number(hvs.npxgFor).toFixed(2) : (hvs.xgFor != null ? Number(hvs.xgFor).toFixed(2) : null);
    var hvA = hvs.npxgAgainst != null ? Number(hvs.npxgAgainst).toFixed(2) : (hvs.xgAgainst != null ? Number(hvs.xgAgainst).toFixed(2) : null);
    var avF = avs.npxgFor != null ? Number(avs.npxgFor).toFixed(2) : (avs.xgFor != null ? Number(avs.xgFor).toFixed(2) : null);
    var avA = avs.npxgAgainst != null ? Number(avs.npxgAgainst).toFixed(2) : (avs.xgAgainst != null ? Number(avs.xgAgainst).toFixed(2) : null);

    $("pane2Content").innerHTML =
      '<div class="card" style="display:flex;flex-direction:column;gap:14px;"><h4 class="card-title">🏟️ 純主場 vs 純作客視覺對比</h4><div style="display:flex;flex-direction:column;gap:12px;">' +
        renderCompareBar("主客場場均 npxGF", hvF, avF, 2.8, "") +
        renderCompareBar("主客場場均 npxGA", hvA, avA, 2.8, "") +
        renderCompareBar("大 2.5 球率", hvs.over25Pct, avs.over25Pct, 100, "%") +
        renderCompareBar("BTTS 雙方入球率", hvs.bttsPct, avs.bttsPct, 100, "%") +
        renderCompareBar("零封率", hvs.cleanSheetPct, avs.cleanSheetPct, 100, "%") +
      '</div><div class="grid-2"><div class="card-subtle" style="border-color:var(--cyan-border);"><strong style="color:var(--cyan);">🏠 ' + E.esc(m.homeTeam) + '</strong><div style="font-size:12px;color:#fff;font-weight:700;margin-top:4px;">' + E.esc(hvs.record || "--") + " ｜ " + E.esc(hvs.goals || "--") + '</div></div><div class="card-subtle" style="border-color:var(--rose-border);"><strong style="color:var(--rose);">✈️ ' + E.esc(m.awayTeam) + '</strong><div style="font-size:12px;color:#fff;font-weight:700;margin-top:4px;">' + E.esc(avs.record || "--") + " ｜ " + E.esc(avs.goals || "--") + '</div></div></div><div class="card-subtle" style="font-size:12.5px;"><strong style="color:var(--cyan);">🏟️ 抗壓評語：</strong>' + E.esc(haa.summary || "--") + "</div></div>" +
      '<div class="card" style="display:flex;flex-direction:column;gap:12px;"><h4 class="card-title" style="color:var(--violet);">⏱️ 上半場節奏拆解</h4><div class="grid-2"><div class="card-subtle"><strong style="color:var(--violet);">' + E.esc(m.homeTeam) + '</strong><div style="font-size:12px;color:#fff;margin-top:4px;">' + E.esc(h1.record || "--") + " ｜ " + E.esc(h1.goals || "--") + '</div><div class="mono" style="font-size:11px;color:var(--text-muted);margin-top:4px;">均入 ' + h1GfDisp + " · 均失 " + h1GaDisp + " · 半大0.5 " + (h1.over05Pct ?? "--") + "%</div></div><div class=\"card-subtle\"><strong style=\"color:var(--fuchsia);\">" + E.esc(m.awayTeam) + '</strong><div style="font-size:12px;color:#fff;margin-top:4px;">' + E.esc(a1.record || "--") + " ｜ " + E.esc(a1.goals || "--") + '</div><div class="mono" style="font-size:11px;color:var(--text-muted);margin-top:4px;">均入 ' + a1GfDisp + " · 均失 " + a1GaDisp + " · 半大0.5 " + (a1.over05Pct ?? "--") + '%</div></div></div><div class="card-subtle" style="font-size:12.5px;"><strong style="color:var(--violet);">⏱️ 半場研判：</strong>' + E.esc(fha.summary || "--") + "</div></div>";

    var hta = m.handicapTierAnalysis || {}, fav = hta.favoriteVsUnderdogTier || {}, dog = hta.underdogVsFavoriteTier || {};
    var favName = hta.favoriteSide === "away" ? m.awayTeam : m.homeTeam, dogName = hta.favoriteSide === "away" ? m.homeTeam : m.awayTeam;
    var pt = params.peerConfig, hMeta = E.getTeamNpxgMeta(m.home, 1.4, 1.25), aMeta = E.getTeamNpxgMeta(m.away, 1.25, 1.3);
    var hFin = (m.home && m.home.finishing) || {}, aFin = (m.away && m.away.finishing) || {};

    function renderSamples(arr, key) {
      var list = Array.isArray(arr) ? arr : (typeof arr === "string" && arr.trim() ? [arr.trim()] : []);
      if (!list.length) return '<div style="font-size:11.5px;color:var(--text-dim);">暫無樣本場次</div>';
      return list.map(function (s) {
        if (typeof s === "string") {
          return '<div class="card-subtle" style="padding:7px 10px;font-size:11.5px;color:#fff;">' + E.esc(s) + "</div>";
        }
        if (!s || typeof s !== "object") return "";
        var ok = !!s[key];
        return '<div class="card-subtle" style="padding:7px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;"><span class="mono" style="color:var(--text-dim);">' + E.esc(s.date || "") + '</span><span style="color:#fff;flex:1;">' + E.esc(s.opponent || "") + '</span><strong class="mono" style="color:#fff;">' + E.esc(s.score || "") + '</strong><span class="pill ' + (ok ? "pill-emerald" : "pill-rose") + '" style="font-size:10px;padding:1px 7px;">' + (key === "covered" ? (ok ? "贏盤" : "輸盤") : (ok ? "守住" : "失守")) + "</span></div>";
      }).join("");
    }

    $("pane3Content").innerHTML =
      '<div class="card" style="border-color:var(--violet-border);display:flex;flex-direction:column;gap:12px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;"><strong style="color:var(--violet);">⚔️ 同級排名對手（雙方正常正選前提）</strong><span class="pill pill-violet">權重 ' + pt.peerWeightPct + "%</span></div>" +
        '<p style="font-size:12.5px;color:var(--text-primary);margin:0;">' + E.esc(hta.tacticalClashSummary || hta.summary || "--") + "</p>" +
        '<div class="grid-2"><div class="card-subtle" style="border-color:var(--cyan-border);display:flex;flex-direction:column;gap:7px;"><div style="display:flex;justify-content:space-between;"><strong style="color:var(--cyan);">⚔️ ' + E.esc(favName) + '</strong><strong class="mono" style="color:var(--cyan);">' + (fav.coverPct ?? "--") + '%</strong></div><div style="font-size:11.5px;color:var(--text-muted);">' + E.esc(fav.tierLabel || "--") + " ｜ " + E.esc(fav.record || "--") + "</div>" + renderSamples(fav.samples, "covered") + '</div><div class="card-subtle" style="border-color:var(--rose-border);display:flex;flex-direction:column;gap:7px;"><div style="display:flex;justify-content:space-between;"><strong style="color:var(--rose);">🛡️ ' + E.esc(dogName) + '</strong><strong class="mono" style="color:var(--emerald);">' + (dog.holdPct ?? "--") + '%</strong></div><div style="font-size:11.5px;color:var(--text-muted);">' + E.esc(dog.tierLabel || "--") + " ｜ " + E.esc(dog.record || "--") + "</div>" + renderSamples(dog.samples, "held") + "</div></div>" +
      "</div>" +
      '<div class="grid-2">' +
        '<div class="card"><strong style="color:var(--cyan);">⚡ ' + E.esc(m.homeTeam) + ' L' + hMeta.matches + ' npxG ＋ 十二碼折算</strong><div class="mono" style="font-size:13px;font-weight:800;color:#fff;margin:8px 0;">npxG ' + hMeta.npxgFor.toFixed(2) + " / " + hMeta.npxgAgainst.toFixed(2) + ' <span style="color:var(--emerald);font-size:11.5px;">→ 折算後 ' + E.safeNum(c.lam.npxgUsed.effHomeF, hMeta.npxgFor).toFixed(2) + " / " + E.safeNum(c.lam.npxgUsed.effHomeA, hMeta.npxgAgainst).toFixed(2) + '</span></div><p style="font-size:12px;color:var(--text-secondary);margin:0;">' + E.esc(hFin.note || "--") + "</p></div>" +
        '<div class="card"><strong style="color:var(--rose);">⚡ ' + E.esc(m.awayTeam) + ' L' + aMeta.matches + ' npxG ＋ 十二碼折算</strong><div class="mono" style="font-size:13px;font-weight:800;color:#fff;margin:8px 0;">npxG ' + aMeta.npxgFor.toFixed(2) + " / " + aMeta.npxgAgainst.toFixed(2) + ' <span style="color:var(--emerald);font-size:11.5px;">→ 折算後 ' + E.safeNum(c.lam.npxgUsed.effAwayF, aMeta.npxgFor).toFixed(2) + " / " + E.safeNum(c.lam.npxgUsed.effAwayA, aMeta.npxgAgainst).toFixed(2) + '</span></div><p style="font-size:12px;color:var(--text-secondary);margin:0;">' + E.esc(aFin.note || "--") + "</p></div>" +
      "</div>";

    var lm = m.lineMovement || {}, op = lm.opening || {}, cl = lm.closing || {}, mech = c.oddsMech, ec = mech.euroConv || {};
    var bookList = Array.isArray(lm.bookmakers) ? lm.bookmakers : [];
    var booksHtml = bookList.length
      ? bookList.map(function (b) {
          var rr = b.returnRate != null ? E.safeNum(b.returnRate, null) : null;
          var isExcluded = rr != null && rr < 86;
          return '<tr style="' + (isExcluded ? "opacity:0.45;" : "") + '"><td style="font-weight:700;color:#fff;">' + E.esc(b.name || "--") + '</td><td class="text-center mono">' + (rr != null ? rr.toFixed(1) + "%" : "--") + '</td><td class="mono">' + E.esc(b.open1x2 || "--") + '</td><td class="mono" style="color:var(--fuchsia);font-weight:700;">' + E.esc(b.close1x2 || "--") + '</td><td class="mono">' + E.esc(b.openAh || "--") + " → " + E.esc(b.closeAh || "--") + '</td><td class="mono" style="color:var(--emerald);">' + E.esc(b.closeOu || b.openOu || "--") + '</td><td class="text-right" style="color:#fff;font-weight:700;">' + E.esc(b.lean || "--") + "</td></tr>";
        }).join("")
      : '<tr><td colspan="7" class="text-center" style="padding:16px;color:var(--text-dim);">暫無多莊初尾盤紀錄</td></tr>';

    $("pane4Content").innerHTML =
      '<div class="card" style="border-color:var(--fuchsia-border);display:flex;flex-direction:column;gap:12px;">' +
        '<strong style="color:var(--fuchsia);">🧭 v3.8 歐亞折算與造熱解盤</strong>' +
        '<div class="grid-3">' +
          '<div class="card-subtle"><div style="font-size:11px;color:var(--fuchsia);font-weight:800;">四大要素</div><div style="font-size:11.5px;color:#fde68a;margin-top:4px;">' + E.esc(mech.fourElemMsg) + "</div></div>" +
          '<div class="card-subtle"><div style="font-size:11px;color:var(--cyan);font-weight:800;">縱向比較</div><div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px;">' + E.esc(mech.heatExplain) + "</div></div>" +
          '<div class="card-subtle" style="border-color:var(--emerald-border);"><div style="font-size:11px;color:var(--emerald);font-weight:800;">橫向優先裁決</div><div style="font-size:11.5px;color:#a7f3d0;margin-top:4px;">' + E.esc(mech.latLabel) + "</div></div>" +
        "</div>" +
        '<div class="grid-2"><div class="card-subtle"><div style="font-size:11px;color:var(--text-muted);">🏁 初盤</div><div class="mono" style="font-weight:700;color:#fff;margin-top:3px;">1X2: ' + (op.homeWin ?? "--") + "/" + (op.draw ?? "--") + "/" + (op.awayWin ?? "--") + " ｜ AH " + (op.ahLine ?? "--") + '</div></div><div class="card-subtle"><div style="font-size:11px;color:var(--fuchsia);">⚡ 尾盤</div><div class="mono" style="font-weight:700;color:#fff;margin-top:3px;">1X2: ' + (cl.homeWin ?? "--") + "/" + (cl.draw ?? "--") + "/" + (cl.awayWin ?? "--") + " ｜ AH " + (cl.ahLine ?? "--") + "</div></div></div>" +
        '<div class="audit-pill audit-con"><span>⚠️</span><span>' + E.esc(lm.trapAlert || "--") + "</span></div>" +
      "</div>" +
      '<div class="card"><div class="data-table-wrap"><table class="data-table"><thead><tr><th>莊家</th><th class="text-center">返還率</th><th>初盤 1X2</th><th>尾盤 1X2</th><th>初→尾讓球</th><th>大小球</th><th class="text-right">偏向</th></tr></thead><tbody>' + booksHtml + "</tbody></table></div></div>";

    function renderRecent(arr) {
      var list = Array.isArray(arr) ? arr : [];
      if (!list.length) return '<div style="font-size:11.5px;color:var(--text-dim);">無紀錄</div>';
      return list.map(function (g) {
        if (typeof g === "string") return '<div class="card-subtle" style="padding:7px 10px;font-size:11.5px;color:#fff;">' + E.esc(g) + "</div>";
        if (!g || typeof g !== "object") return "";
        return '<div class="card-subtle" style="padding:7px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;"><span class="mono" style="color:var(--text-dim);">' + E.esc(g.date || "") + '</span><span style="color:#fff;flex:1;">' + E.esc(g.opponent || "") + '</span><strong class="mono" style="color:#fff;">' + E.esc(g.score || "") + '</strong><span class="wdl-badge wdl-' + E.esc(g.result || "D") + '">' + E.esc(g.result || "") + "</span></div>";
      }).join("");
    }
    var h2h = c.lam.decayedH2H;
    var h2hHtml = h2h.items.length
      ? h2h.items.map(function (h) {
          return '<div class="card-subtle" style="padding:7px 10px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;font-size:11.5px;"><span class="mono" style="color:var(--text-dim);">' + E.esc(h.date) + '</span><span style="color:#fff;font-weight:700;flex:1;">' + E.esc(h.home) + " vs " + E.esc(h.away) + '</span><strong class="mono" style="color:var(--amber);">' + E.esc(h.score) + '</strong><span class="pill mono" style="font-size:10px;">' + E.esc(h.ageLabel) + " · 佔" + h.sharePct + "%</span></div>";
        }).join("")
      : '<div style="font-size:12px;color:var(--text-dim);">無對賽紀錄</div>';

    var newsList = Array.isArray(m.news) ? m.news : (m.news ? [String(m.news)] : []);
    $("pane5Content").innerHTML =
      '<div class="card" style="display:flex;flex-direction:column;gap:10px;"><strong style="color:var(--emerald);">🔄 傷停與替補 VORP</strong>' + buildAbsentCardsHtml(m) + "</div>" +
      '<div class="grid-2"><div class="card" style="display:flex;flex-direction:column;gap:7px;"><strong style="color:var(--cyan);">🏠 ' + E.esc(m.homeTeam) + ' 近況</strong>' + renderRecent(m.home && m.home.leagueRecent5) + '</div><div class="card" style="display:flex;flex-direction:column;gap:7px;"><strong style="color:var(--rose);">✈️ ' + E.esc(m.awayTeam) + ' 近況</strong>' + renderRecent(m.away && m.away.leagueRecent5) + "</div></div>" +
      '<div class="grid-2"><div class="card" style="display:flex;flex-direction:column;gap:8px;"><strong style="color:var(--amber);">⏳ H2H 往績衰減</strong>' + h2hHtml + '</div><div class="card" style="display:flex;flex-direction:column;gap:8px;"><strong style="color:var(--cyan);">📰 焦點情報</strong>' + newsList.map(function (n) { return '<div class="card-subtle" style="font-size:12px;">' + E.esc(n) + "</div>"; }).join("") + "</div></div>";
  }

  function buildAbsentCardsHtml(m) {
    var list = Array.isArray(m.absentPlayers) ? m.absentPlayers : [];
    if (!list.length) return '<div style="font-size:12px;color:var(--text-dim);">暫無傷停紀錄</div>';
    return list.map(function (p, idx) {
      var role = E.detectPlayerRole(p), grade = E.detectReplacementGrade(p), mult = E.getVorpMultiplier(grade);
      var roleLabel = role === "bench" ? "🪑 先列後備" : (role === "gk" ? "🧤 門將換人" : "🚫 真缺陣");
      var roleCls = role === "bench" ? "pill-amber" : (role === "gk" ? "pill-violet" : "pill-rose");
      var gradeLabel = grade === "equal" ? "🟢 平替 (0.25x)" : (grade === "cliff" ? "🔴 斷崖 (1.35x)" : "🟡 微降 (0.80x)");
      var gradeCls = grade === "equal" ? "pill-emerald" : (grade === "cliff" ? "pill-rose" : "pill-cyan");
      return '<div class="card-subtle" style="display:flex;align-items:flex-start;gap:10px;"><input type="checkbox" ' + (p.active ? "checked" : "") + ' onchange="AppUI.toggleAbsent(' + idx + ', this.checked)" style="width:16px;height:16px;margin-top:2px;accent-color:#10b981;cursor:pointer;" /><div style="flex:1;display:flex;flex-direction:column;gap:4px;"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px;"><strong style="font-size:12.5px;color:#fff;">[' + E.esc(p.side === "home" ? m.homeTeam : m.awayTeam) + "] " + E.esc(p.name) + '</strong><div style="display:flex;gap:6px;"><button type="button" class="pill ' + roleCls + '" style="cursor:pointer;" onclick="AppUI.cycleAbsentRole(' + idx + ')">' + roleLabel + '</button><button type="button" class="pill ' + gradeCls + '" style="cursor:pointer;" onclick="AppUI.cycleReplacementGrade(' + idx + ')">' + gradeLabel + '</button><button type="button" class="btn btn-ghost btn-sm" style="padding:2px 6px;font-size:10px;" onclick="AppUI.removeAbsent(' + idx + ')">✕</button></div></div><div style="font-size:11.5px;color:var(--text-muted);">' + E.esc(p.reason || "") + " (VORP " + mult + 'x)</div>' + (p.replacementName ? '<div style="font-size:11.5px;color:var(--cyan);">🔄 替補：' + E.esc(p.replacementName) + "</div>" : "") + "</div></div>";
    }).join("");
  }

  function renderStudioAbsentList(m) { $("studioAbsentList").innerHTML = buildAbsentCardsHtml(m); }

  // -------------------------------------------------------------------------
  // Match Loading & State Mutations
  // -------------------------------------------------------------------------
  function hasValidOddsObj(o) {
    if (!o || typeof o !== "object") return false;
    var priceKeys = ["ahHome", "ahAway", "ouOver", "ouUnder", "htAhHome", "htAhAway", "htOuOver", "htOuUnder"];
    return priceKeys.some(function (k) {
      return o[k] != null && o[k] !== "" && Number.isFinite(Number(o[k])) && Number(o[k]) > 1;
    });
  }

  function applyNpxgToUI(m) {
    var hMeta = E.getTeamNpxgMeta(m.home, 1.4, 1.25), aMeta = E.getTeamNpxgMeta(m.away, 1.25, 1.3);
    $("npxgHomeName").textContent = m.homeTeam || "主隊";
    $("npxgAwayName").textContent = m.awayTeam || "客隊";
    $("npxgHomeSample").textContent = "近 " + hMeta.matches + " 場";
    $("npxgAwaySample").textContent = "近 " + aMeta.matches + " 場";
    $("inHomeNpxgF").value = hMeta.npxgFor.toFixed(2);
    $("inHomeNpxgA").value = hMeta.npxgAgainst.toFixed(2);
    $("inAwayNpxgF").value = aMeta.npxgFor.toFixed(2);
    $("inAwayNpxgA").value = aMeta.npxgAgainst.toFixed(2);
    if ($("inHomePenF")) $("inHomePenF").value = String(hMeta.penaltiesFor != null ? hMeta.penaltiesFor : 0);
    if ($("inHomePenA")) $("inHomePenA").value = String(hMeta.penaltiesAgainst != null ? hMeta.penaltiesAgainst : 0);
    if ($("inAwayPenF")) $("inAwayPenF").value = String(aMeta.penaltiesFor != null ? aMeta.penaltiesFor : 0);
    if ($("inAwayPenA")) $("inAwayPenA").value = String(aMeta.penaltiesAgainst != null ? aMeta.penaltiesAgainst : 0);
    $("npxgHomePens").textContent = hMeta.penaltiesFor != null ? ("🎯 獲 " + hMeta.penaltiesFor + " / 失 " + (hMeta.penaltiesAgainst ?? 0)) : "🎯 獲 0 / 失 0";
    $("npxgAwayPens").textContent = aMeta.penaltiesFor != null ? ("🎯 獲 " + aMeta.penaltiesFor + " / 失 " + (aMeta.penaltiesAgainst ?? 0)) : "🎯 獲 0 / 失 0";
    $("npxgSourceNote").textContent = "📌 數據來源：" + (hMeta.source || aMeta.source || "模型基準 xG");
  }

  function applyContextToUI(ctx) {
    setSelectValueSafe("ctxHomeGk", E.normalizeGkValue(ctx.homeGk), "normal");
    setSelectValueSafe("ctxAwayGk", E.normalizeGkValue(ctx.awayGk), "normal");
    $("ctxHomeLookahead").checked = !!ctx.homeLookahead;
    $("ctxAwayLookahead").checked = !!ctx.awayLookahead;
    $("ctxHomeHeavyLegs").checked = !!ctx.homeHeavyLegs;
    $("ctxAwayHeavyLegs").checked = !!ctx.awayHeavyLegs;
    setSelectValueSafe("ctxWeather", E.normalizeWeather(ctx.weather), "normal");
    $("ctxRelocatedHome").checked = !!ctx.relocatedHome;
    $("ctxHomeZeroDm").checked = !!ctx.homeZeroDm;
    $("ctxAwayZeroDm").checked = !!ctx.awayZeroDm;
    $("ctxHighCardRisk").checked = !!ctx.highCardRisk;
    $("ctxAutoStatus").textContent = "狀態已同步 (" + (ctx._source || "自動") + ")";
  }

  function loadMatchData(rawObj, saveToHistory, isManualPaste) {
    var m = JSON.parse(JSON.stringify(rawObj));
    // Defensive normalization so malformed non-array fields can never crash engine/render
    if (!Array.isArray(m.absentPlayers)) m.absentPlayers = [];
    if (!Array.isArray(m.news)) m.news = m.news ? [String(m.news)] : [];
    if (m.leagueProfile && !Array.isArray(m.leagueProfile.tags)) m.leagueProfile.tags = [];
    if (m.h2h && !Array.isArray(m.h2h.matches)) m.h2h.matches = [];
    if (m.lineMovement && !Array.isArray(m.lineMovement.bookmakers)) m.lineMovement.bookmakers = [];
    E.normalizeLineMovement(m);

    state.currentMatch = m;
    state.selectedScore = null;

    var hasJsonHkjc = hasValidOddsObj(m.hkjcOdds);
    var srcOdds = hasJsonHkjc ? m.hkjcOdds : (m.externalOdds || {});
    var ex = m.externalOdds || {};

    $("inAhLine").value = srcOdds.ahLine != null ? String(srcOdds.ahLine) : (ex.ahLine != null ? String(ex.ahLine) : "");
    $("inAhHomeOdds").value = srcOdds.ahHome != null ? String(srcOdds.ahHome) : (hasJsonHkjc ? "" : (ex.ahHome != null ? String(ex.ahHome) : ""));
    $("inAhAwayOdds").value = srcOdds.ahAway != null ? String(srcOdds.ahAway) : (hasJsonHkjc ? "" : (ex.ahAway != null ? String(ex.ahAway) : ""));
    $("inOuLine").value = srcOdds.ouLine != null ? String(srcOdds.ouLine) : (ex.ouLine != null ? String(ex.ouLine) : "2.5");
    $("inOuOverOdds").value = srcOdds.ouOver != null ? String(srcOdds.ouOver) : (hasJsonHkjc ? "" : (ex.ouOver != null ? String(ex.ouOver) : ""));
    $("inOuUnderOdds").value = srcOdds.ouUnder != null ? String(srcOdds.ouUnder) : (hasJsonHkjc ? "" : (ex.ouUnder != null ? String(ex.ouUnder) : ""));
    $("inHtAhLine").value = srcOdds.htAhLine != null ? String(srcOdds.htAhLine) : (ex.htAhLine != null ? String(ex.htAhLine) : "");
    $("inHtAhHomeOdds").value = srcOdds.htAhHome != null ? String(srcOdds.htAhHome) : "";
    $("inHtAhAwayOdds").value = srcOdds.htAhAway != null ? String(srcOdds.htAhAway) : "";
    $("inHtOuLine").value = srcOdds.htOuLine != null ? String(srcOdds.htOuLine) : (ex.htOuLine != null ? String(ex.htOuLine) : "");
    $("inHtOuOverOdds").value = srcOdds.htOuOver != null ? String(srcOdds.htOuOver) : "";
    $("inHtOuUnderOdds").value = srcOdds.htOuUnder != null ? String(srcOdds.htOuUnder) : "";

    var badgeMode = hasJsonHkjc ? "json_hkjc" : "external";
    var prefilled = getPrefilledHkjcOdds();
    var promptH = ($("promptHome").value || "").trim();
    var promptA = ($("promptAway").value || "").trim();
    var prefillMatchesCurrent = (!promptH && !promptA) || (isSameTeam(promptH, m.homeTeam) && isSameTeam(promptA, m.awayTeam));
    if (isManualPaste && $("lockPrefilledHkjc").checked && prefilled.hasAnyCore && prefillMatchesCurrent) {
      applyPrefilledToDashboardInputs(prefilled);
      badgeMode = "prefilled";
    } else if ((promptH || promptA) && !prefillMatchesCurrent && prefilled.hasAnyCore) {
      // Clear stale Setup Tab 1 prefilled HKJC odds from a different match before updating promptHome/promptAway
      clearPrefilledHkjcSilent();
    }
    setHkjcSourceBadge(badgeMode);

    // Always keep Setup Tab 1 synced to currently loaded match so 16-rule prompt stays up to date
    if ($("promptHome")) $("promptHome").value = m.homeTeam || "";
    if ($("promptAway")) $("promptAway").value = m.awayTeam || "";
    if ($("promptDate") && m.matchDate) $("promptDate").value = m.matchDate;
    updatePromptPreview();

    applyNpxgToUI(m);
    var peerInf = E.inferPeerTacticalFromMatch(m);
    setSelectValueSafe("ctxFavBusBreak", peerInf.favBusBreak, "medium");
    setSelectValueSafe("ctxDogTacticalStance", peerInf.dogStance, "counter_threat");
    $("ctxPeerNormalLineup").checked = peerInf.normalVerified;

    var oaInf = E.inferOddsAnalysisFromMatch(m);
    setSelectValueSafe("ctxStrengthTeam", oaInf.strengthTeam, "even");
    setSelectValueSafe("ctxHotTeam", oaInf.hotTeam, "none");
    setSelectValueSafe("ctxLinePattern", oaInf.linePattern, "static");
    setSelectValueSafe("ctxHeatOutcome", oaInf.heatOutcome, "auto");
    setSelectValueSafe("ctxEuroAsiaCompare", oaInf.euroAsiaCompare, "auto");

    var ctx = E.autoDetectContext(m);
    m.contextFactors = ctx;
    applyContextToUI(ctx);

    recalculate();
    if (saveToHistory) {
      var list = P.saveMatchHistory(m);
      updateHistoryCounters(list.length);
    }
  }

  function updateHistoryCounters(count) {
    $("historyCount").textContent = String(count);
    $("sideHistoryCount").textContent = String(count);
  }

  function renderHistoryList() {
    var list = P.getHistory();
    updateHistoryCounters(list.length);
    if (!list.length) {
      $("historyList").innerHTML = '<div class="card-subtle" style="font-size:12px;color:var(--text-dim);">暫無本機歷史紀錄。</div>';
      return;
    }
    $("historyList").innerHTML = list.map(function (item, idx) {
      return '<div class="card-subtle" style="display:flex;align-items:center;justify-content:space-between;gap:10px;"><div style="min-width:0;"><div style="font-size:13px;font-weight:800;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + E.esc(item.homeTeam) + " vs " + E.esc(item.awayTeam) + '</div><div style="font-size:11px;color:var(--text-muted);">' + E.esc(item.league) + " · " + E.esc(item.matchDate) + '</div></div><div style="display:flex;gap:6px;"><button type="button" class="btn btn-primary btn-sm" onclick="AppUI.loadFromHistory(' + idx + ')">載入</button><button type="button" class="btn btn-danger-soft btn-sm" onclick="AppUI.deleteHistory(' + idx + ')">刪</button></div></div>';
    }).join("");
  }

  function parseAndLoadJson() {
    if (state.isSavingJson) return;
    var parseBtn = $("btnParseJson");
    try {
      var obj = P.parseFlexibleJson($("jsonInput").value);

      // 1. Match against exact Lobby fixture so re-pasting ALWAYS overwrites the same match
      //    and pasting a different match never corrupts a previously opened fixture!
      var matchedFixture = findMatchingLobbyFixture(obj);
      if (matchedFixture) {
        state.activeFixture = matchedFixture;
      } else if (state.activeFixture && !fixtureMatchesObj(state.activeFixture, obj)) {
        state.activeFixture = null;
      }

      // 2. Render the newly pasted analysis immediately
      $("unanalyzedPanel").classList.add("hidden");
      $("analyzedDashboardWrap").classList.remove("hidden");
      $("btnSaveHkjcTop").classList.remove("hidden");
      if ($("btnCopyPromptTop")) $("btnCopyPromptTop").classList.remove("hidden");
      if ($("btnRepasteJsonTop")) $("btnRepasteJsonTop").classList.remove("hidden");
      if ($("btnRefreshAi")) $("btnRefreshAi").classList.toggle("hidden", !state.activeFixture);

      loadMatchData(obj, true, true);

      // Clear textarea after successful parse so next paste never collides with old JSON
      $("jsonInput").value = "";

      // 3. Only save genuine HKJC odds (never persist externalOdds fallback into hkjc_odds!)
      var fid = state.activeFixture ? state.activeFixture.id : null;
      var rawDashHkjc = (state.hkjcOddsSource === "prefilled" || state.hkjcOddsSource === "json_hkjc" || state.hkjcOddsSource === "manual")
        ? readCurrentHkjcPayload()
        : null;
      var hkjcToSave = hasValidOddsObj(rawDashHkjc) ? rawDashHkjc : null;

      var summary = state.lastCalc ? {
        predictedScore: state.lastCalc.predictedScore.label,
        confidenceScore: state.lastCalc.verdict.confidence.score,
        verdictHeadline: state.lastCalc.verdict.headline
      } : null;

      // Immediately show latest analysis in Predict view while syncing to DB/cache
      $("ctxBarStatus").textContent = "⏳ 已載入最新分析，正覆寫存庫...";
      $("ctxBarStatus").className = "pill pill-amber";
      switchView("predict");

      state.isSavingJson = true;
      if (parseBtn) {
        parseBtn.disabled = true;
        parseBtn.textContent = "⏳ 正在覆寫並存庫...";
      }

      API.saveManualJson(fid, obj, hkjcToSave, summary).then(function (res) {
        state.isSavingJson = false;
        if (parseBtn) {
          parseBtn.disabled = false;
          parseBtn.textContent = "⚡ 解析、存庫並進入賽果預測";
        }
        if (res && res.fixture) {
          state.activeFixture = res.fixture;
        } else if (res && res.fixtureId && !state.activeFixture) {
          state.activeFixture = {
            id: res.fixtureId,
            home_team: obj.homeTeam,
            away_team: obj.awayTeam,
            home_en: obj.homeEnglishName || obj.homeTeam,
            away_en: obj.awayEnglishName || obj.awayTeam,
            match_date: obj.matchDate || API.getTodayHktStr(),
            league_name: obj.league || "手動匯入賽事"
          };
        }
        state.activeFixtureAnalyzed = true;
        state.activeAnalysisMeta = {
          fixtureId: (res && res.fixtureId) || fid,
          modelUsed: "manual-json",
          analyzedAt: (res && res.analyzedAt) || new Date().toISOString()
        };
        if ($("btnRefreshAi")) $("btnRefreshAi").classList.toggle("hidden", !state.activeFixture);

        var timeStr = formatTimeHktNow();
        $("ctxBarStatus").textContent = (res && res.localSaved)
          ? ("📥 已覆寫本機快取 (" + timeStr + ")")
          : ("✅ 已覆寫並同步最新分析 (" + timeStr + ")");
        $("ctxBarStatus").className = "pill pill-emerald";
        showToast("✅ 已更新「" + obj.homeTeam + " vs " + obj.awayTeam + "」最新分析並覆寫存庫！", false);

        // Refresh lobby cards in background so Lobby reflects the updated analysis immediately
        loadLobbyFixtures();
      }).catch(function (saveErr) {
        state.isSavingJson = false;
        if (parseBtn) {
          parseBtn.disabled = false;
          parseBtn.textContent = "⚡ 解析、存庫並進入賽果預測";
        }
        var timeStr = formatTimeHktNow();
        $("ctxBarStatus").textContent = "⚠️ 畫面已更新 (" + timeStr + ")，但雲端存庫失敗";
        $("ctxBarStatus").className = "pill pill-rose";
        showToast("⚠️ 畫面已顯示最新分析，但雲端存庫失敗：" + ((saveErr && saveErr.message) || "未知錯誤"), true);
      });
    } catch (err) {
      state.isSavingJson = false;
      if (parseBtn) {
        parseBtn.disabled = false;
        parseBtn.textContent = "⚡ 解析、存庫並進入賽果預測";
      }
      showToast("❌ JSON 格式解析失敗：" + err.message, true);
    }
  }

  function exportCurrentMatchJson() {
    if (!state.currentMatch) return;
    copyTextSafe(JSON.stringify(state.currentMatch, null, 2), "💾 已複製目前賽事完整 JSON！");
  }

  function createQuickMatch() {
    var h = ($("qHomeTeam").value || "").trim(), a = ($("qAwayTeam").value || "").trim();
    if (!h || !a) { showToast("⚠️ 請輸入主隊及客隊名稱！", true); return; }
    var obj = P.buildQuickMatchObject({
      homeTeam: h, awayTeam: a, league: $("qLeague").value, matchDate: $("qDate").value,
      homeRank: $("qHomeRank").value, awayRank: $("qAwayRank").value,
      homeNpxgF: $("qHomeNpxgF").value, homeNpxgA: $("qHomeNpxgA").value,
      awayNpxgF: $("qAwayNpxgF").value, awayNpxgA: $("qAwayNpxgA").value,
      ahLine: $("qAhLine").value, ahHome: $("qAhHome").value, ahAway: $("qAhAway").value,
      ouLine: $("qOuLine").value, ouOver: $("qOuOver").value, ouUnder: $("qOuUnder").value,
      homeWin: $("q1x2H").value, draw: $("q1x2D").value, awayWin: $("q1x2A").value
    });
    state.activeFixture = null;
    $("unanalyzedPanel").classList.add("hidden");
    $("analyzedDashboardWrap").classList.remove("hidden");
    if ($("btnCopyPromptTop")) $("btnCopyPromptTop").classList.remove("hidden");
    if ($("btnRepasteJsonTop")) $("btnRepasteJsonTop").classList.remove("hidden");
    $("ctxBarStatus").textContent = "⚡ 快速手動建立賽事";
    $("ctxBarStatus").className = "pill pill-cyan";
    loadMatchData(obj, true, false);
    switchView("predict");
    showToast("🚀 已建立「" + h + " vs " + a + "」並生成賽果預測！", false);
  }

  function loadDemo(key) {
    var demo = global.DEMO_MATCHES && global.DEMO_MATCHES[key];
    if (!demo) return;
    state.activeFixture = null;
    $("unanalyzedPanel").classList.add("hidden");
    $("analyzedDashboardWrap").classList.remove("hidden");
    $("btnSaveHkjcTop").classList.add("hidden");
    $("btnRefreshAi").classList.add("hidden");
    if ($("btnCopyPromptTop")) $("btnCopyPromptTop").classList.remove("hidden");
    if ($("btnRepasteJsonTop")) $("btnRepasteJsonTop").classList.remove("hidden");
    $("ctxBarStatus").textContent = "📌 內置實戰示範場次";
    $("ctxBarStatus").className = "pill pill-cyan";
    loadMatchData(demo, false, false);
    switchView("predict");
    showToast("⚽ 已載入示範賽事：" + demo.homeTeam + " vs " + demo.awayTeam, false);
  }

  function loadFromHistory(idx) {
    var list = P.getHistory();
    if (!list[idx]) return;
    state.activeFixture = findMatchingLobbyFixture(list[idx].data);
    $("unanalyzedPanel").classList.add("hidden");
    $("analyzedDashboardWrap").classList.remove("hidden");
    if ($("btnCopyPromptTop")) $("btnCopyPromptTop").classList.remove("hidden");
    if ($("btnRepasteJsonTop")) $("btnRepasteJsonTop").classList.remove("hidden");
    if ($("btnRefreshAi")) $("btnRefreshAi").classList.toggle("hidden", !state.activeFixture);
    $("ctxBarStatus").textContent = "🗂️ 已載入本機歷史紀錄 (" + (list[idx].savedAt || "") + ")";
    $("ctxBarStatus").className = "pill pill-cyan";
    loadMatchData(list[idx].data, false, false);
    switchView("predict");
  }

  function deleteHistory(idx) { P.deleteMatchHistory(idx); renderHistoryList(); showToast("🗑️ 已刪除本機紀錄。", false); }
  function onManualHkjcEdit() { setHkjcSourceBadge("manual"); recalculate(); }
  function onNpxgManualEdit() { $("npxgStatusPill").textContent = "✏️ 已手動校準 npxG"; $("npxgStatusPill").className = "pill pill-cyan"; recalculate(); }
  function onPeerTacticalChange() {
    if (!state.currentMatch) return;
    var p = readAllParamsFromUI().peerConfig;
    state.currentMatch.handicapTierAnalysis = state.currentMatch.handicapTierAnalysis || {};
    state.currentMatch.handicapTierAnalysis.normalLineupFilterVerified = p.normalLineupOnly;
    state.currentMatch.handicapTierAnalysis.favoriteVsUnderdogTier = state.currentMatch.handicapTierAnalysis.favoriteVsUnderdogTier || {};
    state.currentMatch.handicapTierAnalysis.underdogVsFavoriteTier = state.currentMatch.handicapTierAnalysis.underdogVsFavoriteTier || {};
    state.currentMatch.handicapTierAnalysis.favoriteVsUnderdogTier.busBreakingAbility = p.favBusBreak;
    state.currentMatch.handicapTierAnalysis.underdogVsFavoriteTier.tacticalStance = p.dogStance;
    recalculate();
  }
  function onOddsAnalysisChange() {
    if (!state.currentMatch) return;
    var ui = readAllParamsFromUI().oddsUI;
    state.currentMatch.lineMovement = state.currentMatch.lineMovement || {};
    state.currentMatch.lineMovement.oddsAnalysis = Object.assign({}, state.currentMatch.lineMovement.oddsAnalysis || {}, ui);
    recalculate();
  }
  function onContextChange() {
    if (!state.currentMatch) return;
    var ctx = readAllParamsFromUI().contextFactors;
    state.currentMatch.contextFactors = ctx;
    applyContextToUI(ctx);
    recalculate();
  }
  function toggleAbsent(idx, checked) { if (state.currentMatch?.absentPlayers?.[idx]) { state.currentMatch.absentPlayers[idx].active = checked; recalculate(); } }
  function cycleAbsentRole(idx) {
    var p = state.currentMatch?.absentPlayers?.[idx];
    if (!p) return;
    var cur = E.detectPlayerRole(p);
    p.roleType = cur === "out" ? "bench" : (cur === "bench" ? "gk" : "out");
    recalculate();
  }
  function cycleReplacementGrade(idx) {
    var p = state.currentMatch?.absentPlayers?.[idx];
    if (!p) return;
    var cur = E.detectReplacementGrade(p);
    var next = cur === "equal" ? "moderate" : (cur === "moderate" ? "cliff" : "equal");
    p.replacementGrade = next;
    recalculate();
  }
  function removeAbsent(idx) { if (state.currentMatch?.absentPlayers) { state.currentMatch.absentPlayers.splice(idx, 1); recalculate(); } }
  function addCustomAbsent() {
    if (!state.currentMatch) return;
    var name = ($("newAbsName").value || "").trim();
    if (!name) { showToast("⚠️ 請先輸入球員名稱！", true); return; }
    state.currentMatch.absentPlayers = state.currentMatch.absentPlayers || [];
    state.currentMatch.absentPlayers.push({
      side: $("newAbsSide").value, name: name, status: "手動新增", roleType: $("newAbsRole").value,
      replacementName: ($("newAbsRep").value || "").trim() || "待確認替補",
      replacementGrade: $("newAbsGrade").value, replacementStats: "手動加入", reason: "手動調整",
      atkDelta: E.safeNum($("newAbsAtk").value, -0.08), defDelta: E.safeNum($("newAbsDef").value, 0), active: true
    });
    $("newAbsName").value = ""; $("newAbsRep").value = "";
    recalculate();
  }
  function fillExternalToHkjc() {
    var ex = state.currentMatch?.externalOdds || {};
    $("inAhLine").value = ex.ahLine != null ? String(ex.ahLine) : "";
    $("inAhHomeOdds").value = ex.ahHome != null ? String(ex.ahHome) : "";
    $("inAhAwayOdds").value = ex.ahAway != null ? String(ex.ahAway) : "";
    $("inOuLine").value = ex.ouLine != null ? String(ex.ouLine) : "";
    $("inOuOverOdds").value = ex.ouOver != null ? String(ex.ouOver) : "";
    $("inOuUnderOdds").value = ex.ouUnder != null ? String(ex.ouUnder) : "";
    setHkjcSourceBadge("external");
    recalculate();
  }

  function fetchLiveExternalOdds(fromLaunchpad) {
    var f = state.activeFixture;
    var m = state.currentMatch;
    var payload = fromLaunchpad
      ? (f ? { fixtureId: f.id, leagueCode: f.league_code, leagueName: f.league_name, homeTeam: f.home_team, awayTeam: f.away_team, homeEn: f.home_en, awayEn: f.away_en } : null)
      : (m ? {
          fixtureId: (f && isSameTeam(f.home_team, m.homeTeam) && isSameTeam(f.away_team, m.awayTeam)) ? f.id : null,
          leagueCode: (f && isSameTeam(f.home_team, m.homeTeam) && isSameTeam(f.away_team, m.awayTeam)) ? f.league_code : "",
          leagueName: m.league || (f && f.league_name) || "",
          homeTeam: m.homeTeam || "",
          awayTeam: m.awayTeam || "",
          homeEn: m.homeEnglishName || (f && f.home_en) || "",
          awayEn: m.awayEnglishName || (f && f.away_en) || ""
        } : null);

    if (!payload || (!payload.homeTeam && !payload.homeEn)) {
      showToast("⚠️ 請先揀選或載入一場球賽！", true);
      return;
    }

    var btn = $(fromLaunchpad ? "btnUaFetchLiveOdds" : "btnFetchLiveOdds");
    var origText = btn ? btn.textContent : "";
    if (btn) { btn.disabled = true; btn.textContent = "⏳ 拉取實盤中..."; }

    API.fetchLiveOdds(payload).then(function (res) {
      if (btn) { btn.disabled = false; btn.textContent = origText; }
      var live = res && res.odds;
      if (!live) { showToast("⚠️ 未能讀取有效外圍實盤。", true); return; }

      var summaryStr = formatLiveOddsSummary(live);
      var remTxt = res.remainingRequests != null ? ("（本月剩餘額度 " + res.remainingRequests + "）") : "";

      if (fromLaunchpad) {
        if (state.activeFixture) {
          state.activeFixture.basic_meta = Object.assign({}, state.activeFixture.basic_meta || {}, { preOdds: live });
        }
        renderLaunchpadLiveOddsBadge(live);
        showToast("✅ 已抓到當刻實盤：" + summaryStr + remTxt, false);
        return;
      }

      if (state.currentMatch) {
        var cur = state.currentMatch;
        var prevEx = cur.externalOdds || {};
        cur.externalOdds = Object.assign({}, prevEx, {
          source: live.source || prevEx.source || "Pinnacle 實時外圍",
          homeWin: live.homeWin != null ? live.homeWin : prevEx.homeWin,
          draw: live.draw != null ? live.draw : prevEx.draw,
          awayWin: live.awayWin != null ? live.awayWin : prevEx.awayWin,
          ahLine: live.ahLine != null ? live.ahLine : prevEx.ahLine,
          ahHome: live.ahHome != null ? live.ahHome : prevEx.ahHome,
          ahAway: live.ahAway != null ? live.ahAway : prevEx.ahAway,
          ouLine: live.ouLine != null ? live.ouLine : prevEx.ouLine,
          ouOver: live.ouOver != null ? live.ouOver : prevEx.ouOver,
          ouUnder: live.ouUnder != null ? live.ouUnder : prevEx.ouUnder
        });

        var lm = E.normalizeLineMovement(cur);
        if (!lm.opening || (lm.opening.homeWin == null && lm.opening.ahLine == null && lm.opening.ouLine == null)) {
          lm.opening = Object.assign({}, lm.closing || {});
        }
        lm.closing = Object.assign({}, lm.closing || {}, {
          homeWin: cur.externalOdds.homeWin,
          draw: cur.externalOdds.draw,
          awayWin: cur.externalOdds.awayWin,
          ahLine: cur.externalOdds.ahLine,
          ahHome: cur.externalOdds.ahHome,
          ahAway: cur.externalOdds.ahAway,
          ouLine: cur.externalOdds.ouLine
        });
        if (Array.isArray(res.bookmakers) && res.bookmakers.length) {
          var existingMap = {};
          (lm.bookmakers || []).forEach(function (b) {
            if (b && b.name) existingMap[String(b.name).toLowerCase()] = b;
          });
          lm.bookmakers = res.bookmakers.map(function (nb) {
            var old = existingMap[String(nb.name || "").toLowerCase()];
            return Object.assign({}, nb, old ? { open1x2: old.open1x2 || nb.open1x2, openAh: old.openAh || nb.openAh, openOu: old.openOu || nb.openOu } : {});
          });
        }

        // Only update dashboard odds inputs when displaying external reference (never overwrite genuine HKJC odds!)
        if (state.hkjcOddsSource === "external") {
          if (cur.externalOdds.ahLine != null) $("inAhLine").value = String(cur.externalOdds.ahLine);
          if (cur.externalOdds.ahHome != null) $("inAhHomeOdds").value = String(cur.externalOdds.ahHome);
          if (cur.externalOdds.ahAway != null) $("inAhAwayOdds").value = String(cur.externalOdds.ahAway);
          if (cur.externalOdds.ouLine != null) $("inOuLine").value = String(cur.externalOdds.ouLine);
          if (cur.externalOdds.ouOver != null) $("inOuOverOdds").value = String(cur.externalOdds.ouOver);
          if (cur.externalOdds.ouUnder != null) $("inOuUnderOdds").value = String(cur.externalOdds.ouUnder);
        }

        recalculate();
        showToast("✅ 已更新當刻外圍實盤並重算：" + summaryStr + remTxt, false);
      }
    }).catch(function (err) {
      if (btn) { btn.disabled = false; btn.textContent = origText; }
      handleApiError(err);
    });
  }
  function clearHkjcOdds() {
    ["inAhHomeOdds", "inAhAwayOdds", "inOuOverOdds", "inOuUnderOdds", "inHtAhHomeOdds", "inHtAhAwayOdds", "inHtOuOverOdds", "inHtOuUnderOdds"].forEach(function (id) { $(id).value = ""; });
    setHkjcSourceBadge("manual");
    recalculate();
  }
  function copy16RulePrompt() {
    var p = getPrefilledHkjcOdds();
    copyTextSafe(P.build16RuleGeminiPrompt($("promptHome").value, $("promptAway").value, $("promptDate").value, p), "📋 已複製 v3.8 16 大鐵律指令！");
  }
  function copyGeminiReview() {
    if (!state.currentMatch || !state.lastCalc) { showToast("⚠️ 請先打開一場已分析球賽！", true); return; }
    copyTextSafe(P.buildGeminiReviewPrompt(state.currentMatch, state.lastCalc, readAllParamsFromUI().contextFactors), "🤖 已複製 Gemini 覆核指令！");
  }
  function copyBriefReport() {
    if (!state.currentMatch || !state.lastCalc) { showToast("⚠️ 請先打開一場已分析球賽！", true); return; }
    copyTextSafe(P.buildTextBriefReport(state.currentMatch, state.lastCalc), "📤 已複製實戰簡報！");
  }

  global.AppUI = {
    submitPin: submitPin, lockDevice: lockDevice,
    toggleSidebar: toggleSidebar, switchView: switchView,
    switchStudioTab: switchStudioTab, switchAnalyticsTab: switchAnalyticsTab,
    switchSetupTab: switchSetupTab, switchScoreDisplay: switchScoreDisplay,
    selectLobbyDate: selectLobbyDate, selectLobbyTier: selectLobbyTier, selectLobbyLeague: selectLobbyLeague,
    toggleHideFinished: toggleHideFinished, runOffFieldScreener: runOffFieldScreener,
    copyOffFieldScreenerPrompt: copyOffFieldScreenerPrompt, closeScreenerPanel: closeScreenerPanel,
    syncCloudFixtures: syncCloudFixtures, openFixture: openFixture,
    triggerAiAnalysis: triggerAiAnalysis, copyPromptForActiveFixture: copyPromptForActiveFixture,
    openRepasteJson: openRepasteJson, saveHkjcToCloud: saveHkjcToCloud,
    selectScore: selectScore, updatePromptPreview: updatePromptPreview,
    syncPrefilledToDashboard: syncPrefilledToDashboard, clearPrefilledHkjc: clearPrefilledHkjc,
    recalculate: recalculate, onManualHkjcEdit: onManualHkjcEdit,
    onNpxgManualEdit: onNpxgManualEdit, onPeerTacticalChange: onPeerTacticalChange,
    onOddsAnalysisChange: onOddsAnalysisChange, onContextChange: onContextChange,
    toggleAbsent: toggleAbsent, cycleAbsentRole: cycleAbsentRole,
    cycleReplacementGrade: cycleReplacementGrade, removeAbsent: removeAbsent,
    addCustomAbsent: addCustomAbsent, fillExternalToHkjc: fillExternalToHkjc,
    fetchLiveExternalOdds: fetchLiveExternalOdds,
    clearHkjcOdds: clearHkjcOdds, parseAndLoadJson: parseAndLoadJson,
    exportCurrentMatchJson: exportCurrentMatchJson, createQuickMatch: createQuickMatch,
    loadDemo: loadDemo, loadFromHistory: loadFromHistory, deleteHistory: deleteHistory,
    copy16RulePrompt: copy16RulePrompt, copyGeminiReview: copyGeminiReview, copyBriefReport: copyBriefReport
  };

  window.addEventListener("DOMContentLoaded", function () {
    var today = API.getTodayHktStr();
    $("promptDate").value = today;
    $("qDate").value = today;
    updateHistoryCounters(P.getHistory().length);
    updatePromptPreview();

    // Preload default demo into single-match dashboard so all views have data ready
    loadMatchData(global.DEMO_MATCHES.lecce_sassuolo, false, false);

    API.init().then(function (st) {
      updateModeBadges();
      if (st.mode === "cloud" && st.pinRequired && !st.authenticated) {
        showLockOverlay(true);
      } else {
        showLockOverlay(false);
        loadLobbyFixtures();
        var initScopeEl = $("screenerScopeSelect");
        var initCached = loadCachedScreener(state.lobbyDate, state.lobbyTier, state.lobbyLeague, initScopeEl ? initScopeEl.value : "next48h");
        if (initCached) {
          state.screenerResult = initCached;
          renderScreenerPanel(initCached);
        }
      }
    });
  });
})(window);
