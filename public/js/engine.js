/* ==========================================================================
   MatchPulse AI v4.0 — Core Football Prediction & v3.8 Odds Engine
   Pure quantitative engine (Dixon-Coles Poisson, HT/FT Convolution,
   L10 npxG, Peer-Tier Weighting, H2H Time Decay, Replacement VORP,
   Euro-Asia Conversion & 3-Track Decision Engine)
   ========================================================================== */
(function (global) {
  "use strict";

  function esc(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch];
    });
  }

  function safeNum(v, fallback) {
    if (v === "" || v == null) return fallback;
    var n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function fmtSign(n, dec) {
    var d = dec == null ? 1 : dec;
    return (n >= 0 ? "+" : "") + Number(n).toFixed(d);
  }

  function getTeamInitials(name, englishName) {
    var src = String(name || englishName || "FC").trim();
    if (!src) return "FC";
    // If CJK characters exist, return first 2 CJK chars
    var cjk = src.match(/[\u4e00-\u9fff]/g);
    if (cjk && cjk.length >= 2) return cjk[0] + cjk[1];
    if (cjk && cjk.length === 1) return cjk[0];
    var parts = src.replace(/[^a-zA-Z0-9\s]/g, "").trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return src.slice(0, 2).toUpperCase();
  }

  function parseLineInput(raw) {
    if (raw == null) return null;
    var s = String(raw).trim().replace(/\s+/g, "");
    if (!s) return null;
    if (s === "平手" || s === "平") return 0;
    if (s.indexOf("/") !== -1) {
      var parts = s.split("/").map(Number);
      if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
        if (parts[0] < 0 && parts[1] > 0) return (parts[0] - parts[1]) / 2;
        return (parts[0] + parts[1]) / 2;
      }
      return null;
    }
    var n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  function formatAhLabel(line) {
    if (line == null || !Number.isFinite(line)) return "";
    if (line === 0) return "平手 (0)";
    var sign = line > 0 ? "+" : "";
    var abs = Math.abs(line);
    var frac = Math.round((abs % 1) * 100);
    if (frac === 25) {
      return sign + (line > 0
        ? (Math.floor(abs) + "/+" + (Math.floor(abs) + 0.5))
        : ("-" + Math.floor(abs) + "/-" + (Math.floor(abs) + 0.5))) + " (" + sign + line + ")";
    }
    if (frac === 75) {
      return sign + (line > 0
        ? ((Math.floor(abs) + 0.5) + "/+" + (Math.floor(abs) + 1))
        : ("-" + (Math.floor(abs) + 0.5) + "/-" + (Math.floor(abs) + 1))) + " (" + sign + line + ")";
    }
    return sign + line;
  }

  function parseScoreStr(scoreStr) {
    var m = String(scoreStr || "").match(/(\d+)\s*[-:]\s*(\d+)/);
    if (!m) return null;
    return { g1: Number(m[1]), g2: Number(m[2]) };
  }

  // Auto-normalize firstHalf.gf / ga when an AI accidentally enters season totals instead of per-match averages
  function normalizeFirstHalfPair(fhObj) {
    if (!fhObj || fhObj.gf == null || fhObj.ga == null) {
      return { valid: false, gf: null, ga: null, autoConverted: false };
    }
    var rawGf = safeNum(fhObj.gf, null);
    var rawGa = safeNum(fhObj.ga, null);
    if (rawGf == null || rawGa == null || rawGf < 0 || rawGa < 0) {
      return { valid: false, gf: null, ga: null, autoConverted: false };
    }
    var mCount = safeNum(fhObj.matches, 0);
    var looksLikeTotals = (
      rawGf >= 2.5 || rawGa >= 2.5 ||
      (mCount >= 4 && Number.isInteger(rawGf) && Number.isInteger(rawGa) && (rawGf + rawGa) >= 4)
    );
    if (looksLikeTotals) {
      if (mCount >= 3) {
        return {
          valid: true,
          gf: Math.max(0.05, Math.min(2.2, rawGf / mCount)),
          ga: Math.max(0.05, Math.min(2.2, rawGa / mCount)),
          autoConverted: true
        };
      }
      // Total entered without valid match count -> ignore rather than exploding htLambda
      return { valid: false, gf: null, ga: null, autoConverted: true };
    }
    return {
      valid: true,
      gf: Math.max(0.05, Math.min(2.2, rawGf)),
      ga: Math.max(0.05, Math.min(2.2, rawGa)),
      autoConverted: false
    };
  }

  // -------------------------------------------------------------------------
  // L10 npxG Metadata
  // -------------------------------------------------------------------------
  function getTeamNpxgMeta(teamObj, fallbackF, fallbackA) {
    var np = (teamObj && teamObj.npxgLast10) || null;
    var hasNative = !!(np && np.npxgFor != null && np.npxgAgainst != null);
    return {
      hasNative: hasNative,
      matches: hasNative ? safeNum(np.matches, 10) : 10,
      npxgFor: hasNative ? safeNum(np.npxgFor, fallbackF) : safeNum(teamObj && teamObj.xgFor, fallbackF),
      npxgAgainst: hasNative ? safeNum(np.npxgAgainst, fallbackA) : safeNum(teamObj && teamObj.xgAgainst, fallbackA),
      npGoalsFor: hasNative && np.npGoalsFor != null ? safeNum(np.npGoalsFor, null) : null,
      npGoalsAgainst: hasNative && np.npGoalsAgainst != null ? safeNum(np.npGoalsAgainst, null) : null,
      penaltiesFor: hasNative && np.penaltiesFor != null ? safeNum(np.penaltiesFor, null) : null,
      penaltiesAgainst: hasNative && np.penaltiesAgainst != null ? safeNum(np.penaltiesAgainst, null) : null,
      source: (np && np.source) || ""
    };
  }

  // -------------------------------------------------------------------------
  // Squad VORP & Context Auto-Detection
  // -------------------------------------------------------------------------
  function detectPlayerRole(p) {
    if (!p) return "out";
    if (p.roleType === "bench" || p.roleType === "gk" || p.roleType === "out") return p.roleType;
    var st = String(p.status || "") + " " + String(p.reason || "");
    var nm = String(p.name || "");
    if (/門將|龍門|\bGK\b/i.test(nm) && !/後備|替補/.test(String(p.status || ""))) return "gk";
    if (/後備|替補|bench|先坐|跌出正選|未任正選/i.test(st)) return "bench";
    return "out";
  }

  function detectReplacementGrade(p) {
    if (!p) return "moderate";
    if (p.replacementGrade === "equal" || p.replacementGrade === "moderate" || p.replacementGrade === "cliff") {
      return p.replacementGrade;
    }
    var txt = String(p.reason || "") + " " + String(p.replacementStats || "") + " " + String(p.replacementName || "");
    if (/平替|無縫|實力相若|5\s*撲|零封|梅開二度|前冠軍|經驗豐富|頂級替補/i.test(txt)) return "equal";
    if (/客串|斷崖|18歲|19歲|20歲小將|無經驗|青年軍|被迫|真空|0\s*撲/i.test(txt)) return "cliff";
    return "moderate";
  }

  function getVorpMultiplier(grade) {
    if (grade === "equal") return 0.25;
    if (grade === "cliff") return 1.35;
    return 0.80;
  }

  function normalizeGkValue(val) {
    if (val === "super") return "super";
    if (val === "backup_proven") return "backup_proven";
    if (val === "backup_weak" || val === "backup") return "backup_weak";
    return "normal";
  }

  function normalizeWeather(val) {
    var s = String(val == null ? "" : val).trim();
    if (!s || s === "normal") return "normal";
    if (s === "cold_snow" || /cold|snow|freeze|frost|雪|嚴寒|冰凍/i.test(s)) return "cold_snow";
    if (s === "heavy_rain" || /rain|wet|shower|storm|drizzle|雨|濕滑|濕熱/i.test(s)) return "heavy_rain";
    return "normal";
  }

  function normalizeEuroAsiaCompare(raw) {
    var s = String(raw == null ? "" : raw).trim();
    if (!s) return "auto";
    if (s === "auto" || s === "lower_payout_home" || s === "lower_payout_away" || s === "overheat_home" || s === "overheat_away" || s === "aligned") {
      return s;
    }
    if (/(主隊|主勝|主讓|主水).*(大熱必死|過熱|低兩級|多開盤)|overheat.*home|home.*overheat/i.test(s)) return "overheat_home";
    if (/(客隊|客勝|客讓|客水).*(大熱必死|過熱|低兩級|多開盤)|overheat.*away|away.*overheat/i.test(s)) return "overheat_away";
    if (/(主隊|主勝|主水|主盤).*(低一級|降低.*賠付|降賠付|防主|撐主)|lower_payout.*home/i.test(s)) return "lower_payout_home";
    if (/(客隊|客勝|客水|客盤).*(低一級|降低.*賠付|降賠付|防客|撐客)|lower_payout.*away/i.test(s)) return "lower_payout_away";
    if (/基本吻合|大致吻合|歐亞吻合|無明顯級差|aligned/i.test(s)) return "aligned";
    return "auto";
  }

  function normalizeLinePattern(raw, openAh, closeAh) {
    var s = String(raw == null ? "" : raw).trim();
    if (s === "static" || s === "similar_dog" || s === "similar_fav" || s === "jump_both_up" || s === "jump_both_down") {
      return s;
    }
    if (s) {
      if (/跳躍升盤|連續升盤|急升|升盤同變|jump.*up/i.test(s)) return "jump_both_up";
      if (/跳躍降盤|急降|連退|退盤同變|降盤同變|jump.*down/i.test(s)) return "jump_both_down";
      if (/相似.*下盤|similar.*dog/i.test(s)) return "similar_dog";
      if (/相似.*上盤|similar.*fav/i.test(s)) return "similar_fav";
      if (/靜態|無變動|維持不變|平穩|static/i.test(s)) return "static";
    }
    return detectDynamicLinePattern(openAh, closeAh);
  }

  function normalizeHeatOutcome(raw) {
    var s = String(raw == null ? "" : raw).trim();
    if (!s) return "auto";
    if (s === "auto" || s === "heat_success" || s === "heat_fail" || s === "mid_water_danger" || s === "neutral") {
      return s;
    }
    if (/中水僵局|既不誘又不阻|mid_water/i.test(s)) return "mid_water_danger";
    if (/造熱不成功|阻盤|阻上|阻下|heat_fail/i.test(s)) return "heat_fail";
    if (/造熱成功|順勢升盤|降水受熱|heat_success/i.test(s)) return "heat_success";
    if (/走勢平穩|無明顯.*造熱|neutral/i.test(s)) return "neutral";
    return "auto";
  }

  function classifyPeerTierLean(leanVal, ahLine) {
    var s = String(leanVal == null ? "" : leanVal).trim();
    if (!s || ahLine == null || ahLine === 0) return "neutral";
    var sl = s.toLowerCase();
    if (/^(under_goals|over_goals|over|under|neutral|even|none|balanced|均勢|五五波|無明顯偏向)$/i.test(sl)) {
      return "neutral";
    }
    var isDog = /受讓方|受讓|下盤|underdog|dog_ah|\bdog\b/i.test(s);
    var isFav = /讓球方|讓波方|上盤|favorite|favourite|fav_ah|\bfav\b/i.test(s);
    if (isFav && !isDog) return "fav";
    if (isDog && !isFav) return "dog";
    if (isFav && isDog) {
      if (/偏受讓|撐受讓|利好受讓|睇受讓|受讓方佔優|守盤佔優/i.test(s)) return "dog";
      if (/偏讓球|撐讓球|利好讓球|睇讓球|讓球方佔優|穿盤佔優/i.test(s)) return "fav";
      return "neutral";
    }
    if (/^(home|home_ah|主|主隊|主勝)$/i.test(sl)) return ahLine < 0 ? "fav" : "dog";
    if (/^(away|away_ah|客|客隊|客勝)$/i.test(sl)) return ahLine > 0 ? "fav" : "dog";
    return "neutral";
  }

  function parseTriplet1x2(val) {
    if (!val) return null;
    if (typeof val === "object") {
      var oh = safeNum(val.homeWin != null ? val.homeWin : val.home, null);
      var od = safeNum(val.draw, null);
      var oa = safeNum(val.awayWin != null ? val.awayWin : val.away, null);
      if (oh > 1 && od > 1 && oa > 1) return { homeWin: oh, draw: od, awayWin: oa };
      return null;
    }
    var m = String(val).match(/(\d+(?:\.\d+)?)\s*[\/\-|,]\s*(\d+(?:\.\d+)?)\s*[\/\-|,]\s*(\d+(?:\.\d+)?)/);
    if (!m) return null;
    var h = Number(m[1]), d = Number(m[2]), a = Number(m[3]);
    if (h > 1 && d > 1 && a > 1) return { homeWin: h, draw: d, awayWin: a };
    return null;
  }

  function fmtTriplet1x2(h, d, a) {
    var hn = safeNum(h, null), dn = safeNum(d, null), an = safeNum(a, null);
    if (hn > 1 && dn > 1 && an > 1) {
      return hn.toFixed(2) + " / " + dn.toFixed(2) + " / " + an.toFixed(2);
    }
    return null;
  }

  function parseLineAndWaters(raw) {
    if (raw == null || raw === "") return { line: null, waterA: null, waterB: null };
    if (typeof raw === "number") {
      return { line: Number.isFinite(raw) ? raw : null, waterA: null, waterB: null };
    }
    var s = String(raw).trim();
    if (!s) return { line: null, waterA: null, waterB: null };
    var waterA = null, waterB = null;
    var wm = s.match(/\(\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*\)/);
    if (wm) {
      var w1 = Number(wm[1]), w2 = Number(wm[2]);
      if (Number.isFinite(w1) && w1 > 1) waterA = w1;
      if (Number.isFinite(w2) && w2 > 1) waterB = w2;
      s = s.replace(wm[0], "").trim();
    }
    var line = parseLineInput(s);
    if (line == null) {
      if (/平手|平/.test(s)) {
        line = 0;
      } else {
        var lm = s.match(/([+-]?\d+(?:\.\d+)?(?:\s*\/\s*[+-]?\d+(?:\.\d+)?)?)/);
        if (lm) line = parseLineInput(lm[1]);
      }
    }
    return { line: line, waterA: waterA, waterB: waterB };
  }

  function normalizeLineMovement(m) {
    if (!m || typeof m !== "object") return { opening: {}, closing: {}, bookmakers: [], oddsAnalysis: {} };
    if (!m.lineMovement || typeof m.lineMovement !== "object") m.lineMovement = {};
    var lm = m.lineMovement;
    var ex = (m.externalOdds && typeof m.externalOdds === "object") ? m.externalOdds : {};

    var rawBooks = Array.isArray(lm.bookmakers) ? lm.bookmakers : [];
    var normBooks = rawBooks.map(function (b) {
      if (!b || typeof b !== "object") return b;
      var o1x2 = b.open1x2 || fmtTriplet1x2(
        b.openHome != null ? b.openHome : b.openingHome,
        b.openDraw != null ? b.openDraw : b.openingDraw,
        b.openAway != null ? b.openAway : b.openingAway
      );
      var c1x2 = b.close1x2 || b.current1x2 || fmtTriplet1x2(
        b.closeHome != null ? b.closeHome : (b.currHome != null ? b.currHome : b.currentHome),
        b.closeDraw != null ? b.closeDraw : (b.currDraw != null ? b.currDraw : b.currentDraw),
        b.closeAway != null ? b.closeAway : (b.currAway != null ? b.currAway : b.currentAway)
      );
      var oAh = b.openAh != null ? String(b.openAh) : (b.openingAh != null ? String(b.openingAh) : null);
      var cAh = b.closeAh != null ? String(b.closeAh) : (b.currAh != null ? String(b.currAh) : (b.currentAh != null ? String(b.currentAh) : null));
      var oOu = b.openOu != null ? String(b.openOu) : (b.openingOu != null ? String(b.openingOu) : null);
      var cOu = b.closeOu != null ? String(b.closeOu) : (b.currOu != null ? String(b.currOu) : (b.currentOu != null ? String(b.currentOu) : null));
      var lean = b.lean || b.stance || b.note || null;
      var rr = b.returnRate != null ? safeNum(b.returnRate, null) : null;
      if (rr == null && c1x2) {
        var tp = parseTriplet1x2(c1x2);
        if (tp) rr = Math.round((100 / (1 / tp.homeWin + 1 / tp.draw + 1 / tp.awayWin)) * 10) / 10;
      }
      if (o1x2 && !b.open1x2) b.open1x2 = o1x2;
      if (c1x2 && !b.close1x2) b.close1x2 = c1x2;
      if (oAh && !b.openAh) b.openAh = oAh;
      if (cAh && !b.closeAh) b.closeAh = cAh;
      if (oOu && !b.openOu) b.openOu = oOu;
      if (cOu && !b.closeOu) b.closeOu = cOu;
      if (lean && !b.lean) b.lean = lean;
      if (rr != null && b.returnRate == null) b.returnRate = rr;
      return b;
    });
    lm.bookmakers = normBooks;

    var b0 = normBooks.length && normBooks[0] && typeof normBooks[0] === "object" ? normBooks[0] : null;
    var op = (lm.opening && typeof lm.opening === "object") ? lm.opening : {};
    var cl = (lm.closing && typeof lm.closing === "object") ? lm.closing : {};

    var flatOpen1x2 = parseTriplet1x2(lm.opening1x2 || lm.open1x2) || (b0 ? parseTriplet1x2(b0.open1x2) : null);
    var flatClose1x2 = parseTriplet1x2(lm.closing1x2 || lm.close1x2 || lm.current1x2) || (b0 ? parseTriplet1x2(b0.close1x2) : null);

    var flatOpenAh = parseLineAndWaters(lm.openingAh != null ? lm.openingAh : (lm.openAh != null ? lm.openAh : (b0 ? b0.openAh : null)));
    var flatCloseAh = parseLineAndWaters(lm.closingAh != null ? lm.closingAh : (lm.currentAh != null ? lm.currentAh : (lm.closeAh != null ? lm.closeAh : (b0 ? b0.closeAh : null))));
    var flatOpenOu = parseLineAndWaters(lm.openingOu != null ? lm.openingOu : (lm.openOu != null ? lm.openOu : (lm.openingOuLine != null ? lm.openingOuLine : (b0 ? b0.openOu : null))));
    var flatCloseOu = parseLineAndWaters(lm.closingOu != null ? lm.closingOu : (lm.currentOu != null ? lm.currentOu : (lm.closeOu != null ? lm.closeOu : (lm.currentOuLine != null ? lm.currentOuLine : (b0 ? b0.closeOu : null)))));

    if (op.homeWin == null) op.homeWin = safeNum(lm.openingHomeWin != null ? lm.openingHomeWin : (lm.openHomeWin != null ? lm.openHomeWin : lm.openHome), flatOpen1x2 ? flatOpen1x2.homeWin : null);
    if (op.draw == null) op.draw = safeNum(lm.openingDraw != null ? lm.openingDraw : lm.openDraw, flatOpen1x2 ? flatOpen1x2.draw : null);
    if (op.awayWin == null) op.awayWin = safeNum(lm.openingAwayWin != null ? lm.openingAwayWin : (lm.openAwayWin != null ? lm.openAwayWin : lm.openAway), flatOpen1x2 ? flatOpen1x2.awayWin : null);
    if (op.ahLine == null) op.ahLine = flatOpenAh.line;
    if (op.ahHome == null) op.ahHome = safeNum(lm.openingAhHome != null ? lm.openingAhHome : lm.openAhHome, flatOpenAh.waterA);
    if (op.ahAway == null) op.ahAway = safeNum(lm.openingAhAway != null ? lm.openingAhAway : lm.openAhAway, flatOpenAh.waterB);
    if (op.ouLine == null) op.ouLine = flatOpenOu.line;

    if (cl.homeWin == null) cl.homeWin = safeNum(lm.closingHomeWin != null ? lm.closingHomeWin : (lm.currentHomeWin != null ? lm.currentHomeWin : (lm.currHome != null ? lm.currHome : (flatClose1x2 ? flatClose1x2.homeWin : ex.homeWin))), null);
    if (cl.draw == null) cl.draw = safeNum(lm.closingDraw != null ? lm.closingDraw : (lm.currentDraw != null ? lm.currentDraw : (lm.currDraw != null ? lm.currDraw : (flatClose1x2 ? flatClose1x2.draw : ex.draw))), null);
    if (cl.awayWin == null) cl.awayWin = safeNum(lm.closingAwayWin != null ? lm.closingAwayWin : (lm.currentAwayWin != null ? lm.currentAwayWin : (lm.currAway != null ? lm.currAway : (flatClose1x2 ? flatClose1x2.awayWin : ex.awayWin))), null);
    if (cl.ahLine == null) cl.ahLine = flatCloseAh.line != null ? flatCloseAh.line : (ex.ahLine != null ? safeNum(ex.ahLine, null) : null);
    if (cl.ahHome == null) cl.ahHome = safeNum(lm.closingAhHome != null ? lm.closingAhHome : (lm.currentAhHome != null ? lm.currentAhHome : (flatCloseAh.waterA != null ? flatCloseAh.waterA : ex.ahHome)), null);
    if (cl.ahAway == null) cl.ahAway = safeNum(lm.closingAhAway != null ? lm.closingAhAway : (lm.currentAhAway != null ? lm.currentAhAway : (flatCloseAh.waterB != null ? flatCloseAh.waterB : ex.ahAway)), null);
    if (cl.ouLine == null) cl.ouLine = flatCloseOu.line != null ? flatCloseOu.line : (ex.ouLine != null ? safeNum(ex.ouLine, null) : null);

    lm.opening = op;
    lm.closing = cl;
    if (!lm.oddsAnalysis || typeof lm.oddsAnalysis !== "object") lm.oddsAnalysis = {};
    return lm;
  }

  function autoDetectContext(m) {
    if (m && m.contextFactors && typeof m.contextFactors === "object") {
      return {
        homeGk: normalizeGkValue(m.contextFactors.homeGk),
        awayGk: normalizeGkValue(m.contextFactors.awayGk),
        homeLookahead: !!m.contextFactors.homeLookahead,
        awayLookahead: !!m.contextFactors.awayLookahead,
        homeHeavyLegs: !!m.contextFactors.homeHeavyLegs,
        awayHeavyLegs: !!m.contextFactors.awayHeavyLegs,
        weather: normalizeWeather(m.contextFactors.weather),
        relocatedHome: !!m.contextFactors.relocatedHome,
        homeZeroDm: !!m.contextFactors.homeZeroDm,
        awayZeroDm: !!m.contextFactors.awayZeroDm,
        highCardRisk: !!m.contextFactors.highCardRisk,
        _source: "JSON 原生欄位"
      };
    }

    var allText = [
      (m.leagueProfile && m.leagueProfile.description) || "",
      ((m.leagueProfile && m.leagueProfile.tags) || []).join(" "),
      (m.news || []).join(" "),
      (m.homeAdvantageAnalysis && m.homeAdvantageAnalysis.summary) || ""
    ].join(" ");
    var hText = ((m.home && m.home.formSummary) || "") + " " + ((m.home && m.home.schedule && m.home.schedule.nextFixture) || "") + " " + ((m.home && m.home.finishing && m.home.finishing.note) || "");
    var aText = ((m.away && m.away.formSummary) || "") + " " + ((m.away && m.away.schedule && m.away.schedule.nextFixture) || "") + " " + ((m.away && m.away.finishing && m.away.finishing.note) || "");

    var homeGk = "normal", awayGk = "normal";
    (m.absentPlayers || []).forEach(function (p) {
      if (!p || !p.active) return;
      if (detectPlayerRole(p) === "gk") {
        var g = detectReplacementGrade(p);
        var gkState = g === "equal" ? "backup_proven" : "backup_weak";
        if (p.side === "home") homeGk = gkState;
        else awayGk = gkState;
      }
    });
    if (homeGk === "normal" && /門神.*救|救回\s*\+?[4-9]|多救\s*\+?[4-9]|換走.*門將/.test(hText)) homeGk = "super";
    if (awayGk === "normal" && /門神.*救|救回\s*\+?[4-9]|多救\s*\+?[4-9]|換走.*門將/.test(aText)) awayGk = "super";

    var bigNextRe = /爭冠|打吡|大戰|生死戰|曼城|阿仙奴|廣島|辛尼特|利物浦|FC東京|皇馬|巴塞|拜仁|保四|護級直接/;
    var hNext = String((m.home && m.home.schedule && m.home.schedule.nextFixture) || "");
    var aNext = String((m.away && m.away.schedule && m.away.schedule.nextFixture) || "");
    var homeLookahead = bigNextRe.test(hNext) && safeNum(m.home && m.home.schedule && m.home.schedule.restDays, 7) <= 5;
    var awayLookahead = bigNextRe.test(aNext) && safeNum(m.away && m.away.schedule && m.away.schedule.restDays, 7) <= 5;

    var heavyRe = /120\s*分鐘|踢足\s*120|加時|少打一人|10\s*人應戰/;
    var homeHeavyLegs = heavyRe.test(hText);
    var awayHeavyLegs = heavyRe.test(aText);

    var weather = "normal";
    if (/落雪|降雪|嚴寒|-[1-9]°C|0°C|1°C|2°C/.test(allText)) weather = "cold_snow";
    else if (/大雨|濕滑|陣雨|有雨|濕熱/.test(allText)) weather = "heavy_rain";

    var relocatedHome = /移師|中立場|非慣常主場|莫倫比斯|高士福|吉朗/.test(allText);
    var homeZeroDm = /零純防中|零防中|雙外援中堅齊缺|雙中堅齊缺|中場屏障.*真空|零後衛/.test(hText);
    var awayZeroDm = /零純防中|零防中|雙外援中堅齊缺|雙中堅齊缺|中場屏障.*真空|零後衛/.test(aText);
    var highCardRisk = /嚴哨|紅牌|火爆|場均\s*[45]\.\d\s*張黃牌|火藥味/.test(allText);

    return {
      homeGk: homeGk, awayGk: awayGk,
      homeLookahead: homeLookahead, awayLookahead: awayLookahead,
      homeHeavyLegs: homeHeavyLegs, awayHeavyLegs: awayHeavyLegs,
      weather: weather, relocatedHome: relocatedHome,
      homeZeroDm: homeZeroDm, awayZeroDm: awayZeroDm, highCardRisk: highCardRisk,
      _source: "由賽事資料自動推算"
    };
  }

  // -------------------------------------------------------------------------
  // Peer-Tier Inference & Time-Decayed H2H
  // -------------------------------------------------------------------------
  function inferPeerTacticalFromMatch(m) {
    var hta = (m && m.handicapTierAnalysis) || {};
    var fav = hta.favoriteVsUnderdogTier || {};
    var dog = hta.underdogVsFavoriteTier || {};

    var favBusBreak = fav.busBreakingAbility;
    if (favBusBreak !== "strong" && favBusBreak !== "medium" && favBusBreak !== "weak") {
      var cov = safeNum(fav.coverPct, 50);
      var txt = String(fav.rating || "") + " " + String(fav.note || "");
      if (cov >= 65 || /破大巴強|穿盤強|大炒/.test(txt)) favBusBreak = "strong";
      else if (cov <= 42 || /破密集弱|偏低|收油|難穿/.test(txt)) favBusBreak = "weak";
      else favBusBreak = "medium";
    }

    var dogStance = dog.tacticalStance;
    if (dogStance !== "park_bus" && dogStance !== "counter_threat" && dogStance !== "open_fight") {
      var hold = safeNum(dog.holdPct, 50);
      var dTxt = String(dog.rating || "") + " " + String(dog.note || "");
      if (/死守|鐵桶|泊大巴|密集防守/.test(dTxt)) dogStance = "park_bus";
      else if (hold <= 25 || /0%守盤|崩盤|對攻|大敗/.test(dTxt)) dogStance = "open_fight";
      else dogStance = "counter_threat";
    }

    var normalVerified = hta.normalLineupFilterVerified !== false;
    return {
      favBusBreak: favBusBreak,
      dogStance: dogStance,
      normalVerified: normalVerified
    };
  }

  function calcDecayedH2H(m) {
    var list = (m && m.h2h && Array.isArray(m.h2h.matches)) ? m.h2h.matches.slice() : [];
    if (!list.length) {
      return {
        items: [],
        totalRawWeight: 0,
        weightedHomeGd: 0,
        weightedTotalGoals: null,
        leanSide: "neutral",
        summaryText: "無對賽往績（往績影響 0%）"
      };
    }

    var refDate = new Date((m && m.matchDate) || "2026-12-13");
    var refMs = Number.isFinite(refDate.getTime()) ? refDate.getTime() : Date.now();

    list.sort(function (a, b) {
      var da = new Date(a.date || "2020-01-01").getTime();
      var db = new Date(b.date || "2020-01-01").getTime();
      return (Number.isFinite(db) ? db : 0) - (Number.isFinite(da) ? da : 0);
    });

    var homeName = String((m && m.homeTeam) || "").trim();
    var awayName = String((m && m.awayTeam) || "").trim();
    var sumW = 0, sumGd = 0, sumGoals = 0, sumGoalW = 0;

    var items = list.map(function (item, idx) {
      var d = new Date(item.date || "");
      var ageYears = Number.isFinite(d.getTime()) ? Math.max(0, (refMs - d.getTime()) / (365.25 * 24 * 3600 * 1000)) : (idx * 0.7 + 0.5);

      var timeFactor = 0.08;
      var ageLabel = ">3年前";
      if (ageYears <= 0.5) { timeFactor = 1.00; ageLabel = "半年內"; }
      else if (ageYears <= 1.0) { timeFactor = 0.75; ageLabel = "0.5-1年"; }
      else if (ageYears <= 2.0) { timeFactor = 0.45; ageLabel = "1-2年前"; }
      else if (ageYears <= 3.0) { timeFactor = 0.20; ageLabel = "2-3年前"; }

      var rankFactor = Math.pow(0.88, idx);
      var rawWeight = timeFactor * rankFactor;

      var sc = parseScoreStr(item.score);
      var curHomeGd = 0;
      var totG = null;
      if (sc) {
        totG = sc.g1 + sc.g2;
        var hStr = String(item.home || "").trim();
        var aStr = String(item.away || "").trim();
        if (homeName && hStr && (hStr.indexOf(homeName) !== -1 || homeName.indexOf(hStr) !== -1)) {
          curHomeGd = sc.g1 - sc.g2;
        } else if (homeName && aStr && (aStr.indexOf(homeName) !== -1 || homeName.indexOf(aStr) !== -1)) {
          curHomeGd = sc.g2 - sc.g1;
        } else if (awayName && hStr && (hStr.indexOf(awayName) !== -1 || awayName.indexOf(hStr) !== -1)) {
          curHomeGd = sc.g2 - sc.g1;
        } else {
          curHomeGd = sc.g1 - sc.g2;
        }
        sumW += rawWeight;
        sumGd += curHomeGd * rawWeight;
        sumGoals += totG * rawWeight;
        sumGoalW += rawWeight;
      }

      return {
        date: item.date || "--",
        comp: item.comp || "",
        home: item.home || "",
        away: item.away || "",
        score: item.score || "--",
        ageLabel: ageLabel,
        timeFactorPct: Math.round(rawWeight * 100),
        rawWeight: rawWeight,
        curHomeGd: curHomeGd,
        totG: totG
      };
    });

    var normSum = items.reduce(function (acc, x) { return acc + x.rawWeight; }, 0);
    items.forEach(function (x) {
      x.sharePct = normSum > 0 ? Math.round((x.rawWeight / normSum) * 100) : 0;
    });

    var weightedHomeGd = sumW > 0 ? (sumGd / sumW) : 0;
    var weightedTotalGoals = sumGoalW > 0 ? (sumGoals / sumGoalW) : null;
    var leanSide = "neutral";
    if (weightedHomeGd >= 0.35) leanSide = "home";
    else if (weightedHomeGd <= -0.35) leanSide = "away";

    var recentTopShare = items.slice(0, 2).reduce(function (acc, x) { return acc + x.sharePct; }, 0);
    var leanTxt = leanSide === "home" ? ("偏" + homeName) : (leanSide === "away" ? ("偏" + awayName) : "均勢");
    var summaryText = "共 " + items.length + " 場（近2場佔比 " + recentTopShare + "% · 加權淨勝 " + fmtSign(weightedHomeGd, 2) + " · " + leanTxt + "）";

    return {
      items: items,
      totalRawWeight: sumW,
      weightedHomeGd: weightedHomeGd,
      weightedTotalGoals: weightedTotalGoals,
      leanSide: leanSide,
      summaryText: summaryText
    };
  }

  // -------------------------------------------------------------------------
  // v3.8 Odds Mechanics & Euro-Asia Conversion Engine
  // -------------------------------------------------------------------------
  function calcDevig1x2(h, d, a) {
    if (!h || !d || !a || h <= 1 || d <= 1 || a <= 1) return null;
    var ih = 1 / h, id = 1 / d, ia = 1 / a;
    var s = ih + id + ia;
    return { pH: ih / s, pD: id / s, pA: ia / s, overround: (s - 1) * 100 };
  }

  function detectDynamicLinePattern(openAh, closeAh) {
    if (openAh == null || closeAh == null || !Number.isFinite(openAh) || !Number.isFinite(closeAh)) return "static";
    var diff = closeAh - openAh;
    if (Math.abs(diff) < 0.01) return "static";
    var absO = Math.abs(openAh), absC = Math.abs(closeAh);
    if (Math.abs(diff) >= 0.5 && ((absO <= 0.25 && absC >= 0.75) || (absO >= 0.75 && absC <= 0.25) || (absO >= 1.0 && absO <= 1.25 && absC >= 1.75) || (absO >= 1.75 && absC <= 1.25))) {
      var favDeepened = absC > absO;
      return favDeepened ? "jump_both_up" : "jump_both_down";
    }
    if ((absO <= 0.5 && absC <= 0.5) || (absO >= 1.0 && absO <= 1.5 && absC >= 1.0 && absC <= 1.5)) {
      return "similar_dog";
    }
    if ((absO >= 0.5 && absO <= 1.0 && absC >= 0.5 && absC <= 1.0) || (absO >= 1.5 && absO <= 2.0 && absC >= 1.5 && absC <= 2.0)) {
      return "similar_fav";
    }
    return absC > absO ? "jump_both_up" : "jump_both_down";
  }

  function computeEuroToAsianConversion(m, actualAhLine, actualAhHome, actualAhAway) {
    var lm = normalizeLineMovement(m);
    var cl = lm.closing || {};
    var ex = (m && m.externalOdds) || {};

    var books = Array.isArray(lm.bookmakers) ? lm.bookmakers : [];
    var filteredBooks = [];
    var excludedLowReturn = [];
    var smallSharpBooks = [];

    books.forEach(function (b) {
      var rr = b.returnRate != null ? safeNum(b.returnRate, null) : null;
      if (rr == null && b.close1x2) {
        var parts = String(b.close1x2).split("/").map(Number);
        if (parts.length === 3 && parts[0] > 1 && parts[1] > 1 && parts[2] > 1) {
          rr = Math.round((100 / (1 / parts[0] + 1 / parts[1] + 1 / parts[2])) * 10) / 10;
        }
      }
      var entry = Object.assign({}, b, { _calcReturnRate: rr });
      if (rr != null && rr < 86) {
        excludedLowReturn.push(entry);
      } else {
        filteredBooks.push(entry);
        if (b.bookType === "small" || /小莊|小公司|中小/.test(String(b.name || "") + " " + String(b.lean || ""))) {
          smallSharpBooks.push(entry);
        }
      }
    });

    var h1x2 = safeNum(cl.homeWin, safeNum(ex.homeWin, null));
    var d1x2 = safeNum(cl.draw, safeNum(ex.draw, null));
    var a1x2 = safeNum(cl.awayWin, safeNum(ex.awayWin, null));
    var devig = calcDevig1x2(h1x2, d1x2, a1x2);
    var returnRate = devig ? (10000 / (100 + devig.overround)) : null;

    if (!devig) {
      return {
        available: false, returnRate: null, impliedAhLine: null,
        impliedHomeWater: null, impliedAwayWater: null,
        autoCompare: "aligned", compareLabel: "缺終賠 1X2 無法折算",
        filteredBooks: filteredBooks, excludedLowReturn: excludedLowReturn, smallSharpBooks: smallSharpBooks
      };
    }

    var pH = devig.pH, pD = devig.pD, pA = devig.pA;
    var netAdv = pH - pA;
    var impliedLine = 0;
    if (netAdv >= 0.78) impliedLine = -2.25;
    else if (netAdv >= 0.72) impliedLine = -2.0;
    else if (netAdv >= 0.65) impliedLine = -1.75;
    else if (netAdv >= 0.56) impliedLine = -1.5;
    else if (netAdv >= 0.46) impliedLine = -1.25;
    else if (netAdv >= 0.34) impliedLine = -1.0;
    else if (netAdv >= 0.23) impliedLine = -0.75;
    else if (netAdv >= 0.11) impliedLine = -0.5;
    else if (netAdv >= 0.03) impliedLine = -0.25;
    else if (netAdv <= -0.78) impliedLine = 2.25;
    else if (netAdv <= -0.72) impliedLine = 2.0;
    else if (netAdv <= -0.65) impliedLine = 1.75;
    else if (netAdv <= -0.56) impliedLine = 1.5;
    else if (netAdv <= -0.46) impliedLine = 1.25;
    else if (netAdv <= -0.34) impliedLine = 1.0;
    else if (netAdv <= -0.23) impliedLine = 0.75;
    else if (netAdv <= -0.11) impliedLine = 0.5;
    else if (netAdv <= -0.03) impliedLine = 0.25;

    var euroHomeEff = 0.5;
    if (actualAhLine === 0) {
      euroHomeEff = pH / Math.max(0.01, pH + pA);
    } else if (actualAhLine === -0.5) {
      euroHomeEff = pH;
    } else if (actualAhLine === 0.5) {
      euroHomeEff = pH + pD;
    } else if (actualAhLine === -0.25) {
      euroHomeEff = pH / Math.max(0.01, pH + 0.5 * pD + pA);
    } else if (actualAhLine === 0.25) {
      euroHomeEff = (pH + 0.5 * pD) / Math.max(0.01, pH + 0.5 * pD + pA);
    } else {
      var lineGap = (actualAhLine != null ? actualAhLine : impliedLine) - impliedLine;
      euroHomeEff = Math.max(0.15, Math.min(0.85, 0.50 + lineGap * 0.28));
    }
    var impliedHomeWater = 0.95 / Math.max(0.12, Math.min(0.88, euroHomeEff));
    var impliedAwayWater = 0.95 / Math.max(0.12, Math.min(0.88, 1 - euroHomeEff));

    var autoCompare = "aligned";
    var compareLabel = "歐亞基本吻合";
    var lineDiff = (actualAhLine != null) ? (actualAhLine - impliedLine) : 0;

    if (actualAhHome && actualAhAway && actualAhLine != null) {
      var homeDiff = impliedHomeWater - actualAhHome;
      var awayDiff = impliedAwayWater - actualAhAway;

      if (lineDiff <= -0.25 && homeDiff >= 0.04) {
        autoCompare = "overheat_home";
        compareLabel = "主隊多開盤且壓水 → 大熱必死警號（反手睇客）";
      } else if (lineDiff >= 0.25 && awayDiff >= 0.04) {
        autoCompare = "overheat_away";
        compareLabel = "客隊多開盤且壓水 → 大熱必死警號（反手睇主）";
      } else if (homeDiff >= 0.14) {
        autoCompare = "overheat_home";
        compareLabel = "實盤主水比歐賠折算低兩級 → 主隊大熱必死";
      } else if (awayDiff >= 0.14) {
        autoCompare = "overheat_away";
        compareLabel = "實盤客水比歐賠折算低兩級 → 客隊大熱必死";
      } else if (homeDiff >= 0.04 && homeDiff < 0.14) {
        autoCompare = "lower_payout_home";
        compareLabel = "實盤主水比歐賠折算低一級 → 莊家降低主隊賠付";
      } else if (awayDiff >= 0.04 && awayDiff < 0.14) {
        autoCompare = "lower_payout_away";
        compareLabel = "實盤客水比歐賠折算低一級 → 莊家降低客隊賠付";
      } else if (lineDiff <= -0.25) {
        autoCompare = "lower_payout_home";
        compareLabel = "亞盤較歐平多開一格主讓 → 須重視主隊上盤";
      } else if (lineDiff >= 0.25) {
        autoCompare = "lower_payout_away";
        compareLabel = "亞盤較歐平少開主讓 → 須重視客隊下盤";
      }
    }

    return {
      available: true, returnRate: returnRate, impliedAhLine: impliedLine,
      impliedHomeWater: impliedHomeWater, impliedAwayWater: impliedAwayWater,
      autoCompare: autoCompare, compareLabel: compareLabel,
      filteredBooks: filteredBooks, excludedLowReturn: excludedLowReturn, smallSharpBooks: smallSharpBooks
    };
  }

  function inferOddsAnalysisFromMatch(m) {
    var lm = normalizeLineMovement(m);
    var oa = lm.oddsAnalysis || {};
    var op = lm.opening || {};
    var cl = lm.closing || {};
    var ex = (m && m.externalOdds) || {};

    var openAh = op.ahLine != null ? safeNum(op.ahLine, null) : null;
    var closeAh = cl.ahLine != null ? safeNum(cl.ahLine, safeNum(ex.ahLine, null)) : safeNum(ex.ahLine, null);

    var strengthTeam = oa.strengthTeam;
    if (strengthTeam !== "home" && strengthTeam !== "away" && strengthTeam !== "even") {
      if (closeAh != null && closeAh <= -0.25) strengthTeam = "home";
      else if (closeAh != null && closeAh >= 0.25) strengthTeam = "away";
      else strengthTeam = "even";
    }

    var hotTeam = oa.hotTeam || oa.initialHeatSide;
    if (hotTeam !== "home" && hotTeam !== "away" && hotTeam !== "none") {
      if (op.ahHome && op.ahAway && op.ahHome < op.ahAway - 0.04) hotTeam = "home";
      else if (op.ahHome && op.ahAway && op.ahAway < op.ahHome - 0.04) hotTeam = "away";
      else hotTeam = "none";
    }

    return {
      strengthTeam: strengthTeam,
      hotTeam: hotTeam,
      linePattern: normalizeLinePattern(oa.linePattern, openAh, closeAh),
      heatOutcome: normalizeHeatOutcome(oa.heatOutcome),
      euroAsiaCompare: normalizeEuroAsiaCompare(oa.euroAsiaCompare)
    };
  }

  function analyzeOddsMechanics(m, activeAhLine, uiOverride) {
    var lm = normalizeLineMovement(m);
    var oa = lm.oddsAnalysis || {};
    var op = lm.opening || {};
    var cl = lm.closing || {};
    var ex = (m && m.externalOdds) || {};
    var uiRaw = uiOverride || inferOddsAnalysisFromMatch(m);

    var closeAh = cl.ahLine != null ? safeNum(cl.ahLine, safeNum(ex.ahLine, activeAhLine)) : safeNum(ex.ahLine, activeAhLine);
    var closeAhH = safeNum(cl.ahHome, safeNum(ex.ahHome, null));
    var closeAhA = safeNum(cl.ahAway, safeNum(ex.ahAway, null));
    var openAh = op.ahLine != null ? safeNum(op.ahLine, closeAh) : closeAh;
    var openAhH = safeNum(op.ahHome, closeAhH);
    var openAhA = safeNum(op.ahAway, closeAhA);

    var ui = {
      strengthTeam: (uiRaw.strengthTeam === "home" || uiRaw.strengthTeam === "away" || uiRaw.strengthTeam === "even") ? uiRaw.strengthTeam : "even",
      hotTeam: (uiRaw.hotTeam === "home" || uiRaw.hotTeam === "away" || uiRaw.hotTeam === "none") ? uiRaw.hotTeam : "none",
      linePattern: normalizeLinePattern(uiRaw.linePattern, openAh, closeAh),
      heatOutcome: normalizeHeatOutcome(uiRaw.heatOutcome),
      euroAsiaCompare: normalizeEuroAsiaCompare(uiRaw.euroAsiaCompare)
    };

    var euroConv = computeEuroToAsianConversion(m, closeAh, closeAhH, closeAhA);

    var fourElemMsg = "實力與熱點均衡，需看終盤水位停位與歐亞級差。";
    var fourElemLean = "neutral";
    if (ui.hotTeam !== "none" && ui.strengthTeam !== "even") {
      if (ui.strengthTeam === ui.hotTeam) {
        var coldName = ui.hotTeam === "home" ? (m.awayTeam || "客隊") : (m.homeTeam || "主隊");
        fourElemMsg = "⚠️ 實力隊與熱點隊重合（信冷不信熱）：提防大熱必死，" + coldName + " 即使高水亦具備跑出條件！";
        fourElemLean = ui.hotTeam === "home" ? "away" : "home";
      } else {
        var strName = ui.strengthTeam === "home" ? (m.homeTeam || "主隊") : (m.awayTeam || "客隊");
        fourElemMsg = "🎯 實力隊非熱點隊：若莊家造勢指向實力方，提防誰熱誰死；若熱點隊受熱反撐實力方 " + strName + "（水位不高更佳）。";
        fourElemLean = ui.strengthTeam;
      }
    } else if (ui.hotTeam !== "none") {
      var coldName2 = ui.hotTeam === "home" ? (m.awayTeam || "客隊") : (m.homeTeam || "主隊");
      fourElemMsg = "👀 實力相近但單邊受熱：留意冷門方 " + coldName2 + "（信冷不信熱）。";
    }

    var effectiveHeat = ui.heatOutcome;
    var heatExplain = "";
    var isMidWater = !!(closeAhH && closeAhA && closeAhH >= 1.88 && closeAhH <= 1.94 && closeAhA >= 1.88 && closeAhA <= 1.94);

    if (effectiveHeat === "auto") {
      if (isMidWater && Math.abs((closeAh || 0) - (openAh || 0)) < 0.01) {
        effectiveHeat = "mid_water_danger";
        heatExplain = "終盤兩邊停於中水 (" + closeAhH.toFixed(2) + "/" + closeAhA.toFixed(2) + ")，既不誘又不阻，極危險！";
      } else if (ui.hotTeam !== "none" && openAh != null && closeAh != null) {
        var hotIsHome = ui.hotTeam === "home";
        var lineDeepenedForHot = hotIsHome ? (closeAh < openAh) : (closeAh > openAh);
        var waterDroppedForHot = hotIsHome ? (closeAhH && openAhH && closeAhH < openAhH - 0.03) : (closeAhA && openAhA && closeAhA < openAhA - 0.03);
        var lineEasedForHot = hotIsHome ? (closeAh > openAh) : (closeAh < openAh);
        var waterRoseForHot = hotIsHome ? (closeAhH && openAhH && closeAhH > openAhH + 0.03) : (closeAhA && openAhA && closeAhA > openAhA + 0.03);

        if (lineDeepenedForHot || waterDroppedForHot) {
          effectiveHeat = "heat_success";
          heatExplain = "受熱方（" + (hotIsHome ? m.homeTeam : m.awayTeam) + "）初→終升盤或降水＝造熱成功，易出非受熱方。";
        } else if (lineEasedForHot || waterRoseForHot) {
          effectiveHeat = "heat_fail";
          heatExplain = "受熱方（" + (hotIsHome ? m.homeTeam : m.awayTeam) + "）初→終降盤或升水＝造熱不成功（阻盤），反撐受熱方。";
        } else {
          effectiveHeat = "neutral";
          heatExplain = "初終盤口與水位變動輕微，無明顯單邊造熱。";
        }
      } else {
        effectiveHeat = "neutral";
        heatExplain = "未見明顯單邊初盤造熱，轉以橫向（終盤 vs 終賠）裁決。";
      }
    } else {
      if (effectiveHeat === "heat_success") heatExplain = "縱向確認造熱成功（受熱方升盤／降水）→ 易出非受熱一方。";
      else if (effectiveHeat === "heat_fail") heatExplain = "縱向確認造熱不成功（受熱方降盤／升水阻盤）→ 反撐受熱一方。";
      else if (effectiveHeat === "mid_water_danger") heatExplain = "中水僵局（既不誘又不阻）→ 盤口訊號模糊，風險極高！";
      else heatExplain = "初終盤口走勢平穩。";
    }

    var longSide = "neutral";
    if (ui.hotTeam !== "none") {
      if (effectiveHeat === "heat_success") longSide = ui.hotTeam === "home" ? "away" : "home";
      else if (effectiveHeat === "heat_fail") longSide = ui.hotTeam;
    }

    var effectiveLateral = ui.euroAsiaCompare === "auto" ? euroConv.autoCompare : ui.euroAsiaCompare;
    var latSide = "neutral";
    var latLabel = euroConv.compareLabel;
    if (effectiveLateral === "lower_payout_home") { latSide = "home"; latLabel = "主隊實盤比終賠折算低一級（莊家降低主隊賠付 → 撐主）"; }
    else if (effectiveLateral === "lower_payout_away") { latSide = "away"; latLabel = "客隊實盤比終賠折算低一級（莊家降低客隊賠付 → 撐客）"; }
    else if (effectiveLateral === "overheat_home") { latSide = "away"; latLabel = "主隊比終賠折算低兩級／多開盤（主隊大熱必死 → 反手撐客）"; }
    else if (effectiveLateral === "overheat_away") { latSide = "home"; latLabel = "客隊比終賠折算低兩級／多開盤（客隊大熱必死 → 反手撐主）"; }
    else if (effectiveLateral === "aligned") { latSide = "neutral"; latLabel = "終盤與終賠歐亞基本吻合，依冷熱與水位停位判斷"; }

    var lineOddsConflict = false;
    if (op.homeWin && cl.homeWin && openAh != null && closeAh != null) {
      var euroHomeDown = cl.homeWin < op.homeWin * 0.96;
      var euroHomeUp = cl.homeWin > op.homeWin * 1.04;
      var ahHomeDeeper = closeAh < openAh;
      var ahHomeShallower = closeAh > openAh;
      if ((euroHomeDown && ahHomeShallower) || (euroHomeUp && ahHomeDeeper)) {
        lineOddsConflict = true;
      }
    }

    var longLatConflict = (longSide !== "neutral" && latSide !== "neutral" && longSide !== latSide);
    var finalSide = latSide !== "neutral" ? latSide : longSide;

    var staticNotes = [];
    var checkLine = activeAhLine != null ? activeAhLine : closeAh;
    if (checkLine === 0) {
      staticNotes.push("平手盤 (0)：通常唔易打和（和波莊家僅抽 5% 利潤太薄），重點揀勝方。");
    } else if (Math.abs(checkLine || 0) === 0.25) {
      staticNotes.push("平半盤 (0/0.5)：讓球方高水常意在誘上，多數行下盤，惟需核實是否屬阻上。");
    } else if (Math.abs(checkLine || 0) === 0.5) {
      staticNotes.push("半球生死盤 (0.5)：最凶險！低水多表信心足、高水多表信心不足，極易藏誘盤。");
    } else if (Math.abs(checkLine || 0) === 0.75) {
      staticNotes.push("半一盤 (0.5/1)：差距細時易誘下盤博輸半贏全；實力差距大時反係下盤必殺盤！");
    } else if (Math.abs(checkLine || 0) >= 1.25) {
      staticNotes.push("深盤 (" + checkLine + ")：信深不信淺，靜態認可上盤贏波面大，但需核對是否過熱或留力。");
    }
    if (isMidWater) {
      staticNotes.push("⚠️ 中水警號 (" + closeAhH.toFixed(2) + "/" + closeAhA.toFixed(2) + ")：既不誘又不阻，非常危險！");
    }
    if (lineOddsConflict) {
      staticNotes.push("⚖️ 盤口與歐賠變化方向不一致 → 嚴守鐵律「信盤口，不信賠率」！");
    }

    var devilsAdvocate = oa.devilsAdvocate || (
      finalSide === "home"
        ? ("換位思考：假設企喺對立面買 " + m.awayTeam + "，最有力理由係咩？會唔會其實係誘上盤？")
        : (finalSide === "away"
          ? ("換位思考：假設企喺對立面買 " + m.homeTeam + "，會唔會莊家升主水其實係「阻上」而非不看好？")
          : "換位思考：盤口未見單邊絕對壓制，反面理據難以徹底駁倒，宜保守控注或觀望。")
    );
    var counterRefuted = oa.counterRefuted === true;
    var counterConclusion = oa.counterConclusion || (counterRefuted
      ? "已結合基本面與歐亞橫向級差成功駁倒對立面。"
      : "落注前請務必自問能否徹底否定對立面理據；駁唔倒就切忌重注！");

    return {
      ui: ui, euroConv: euroConv, fourElemMsg: fourElemMsg, fourElemLean: fourElemLean,
      effectiveHeat: effectiveHeat, heatExplain: heatExplain,
      effectiveLateral: effectiveLateral, latLabel: latLabel,
      longSide: longSide, latSide: latSide, longLatConflict: longLatConflict,
      lineOddsConflict: lineOddsConflict, isMidWater: isMidWater, finalSide: finalSide,
      staticNotes: staticNotes, devilsAdvocate: devilsAdvocate,
      counterRefuted: counterRefuted, counterConclusion: counterConclusion
    };
  }

  // -------------------------------------------------------------------------
  // Dixon-Coles Bivariate Poisson + HT/FT Convolution + Result Analytics
  // -------------------------------------------------------------------------
  function poissonPmf(k, lam) {
    var res = Math.exp(-lam);
    for (var i = 1; i <= k; i++) res *= lam / i;
    return res;
  }

  function buildScoreMatrix(lamH, lamA, rho, maxG) {
    var N = maxG || 8;
    var mat = [];
    var sum = 0;
    for (var i = 0; i <= N; i++) {
      mat[i] = [];
      var pH = poissonPmf(i, lamH);
      for (var j = 0; j <= N; j++) {
        var p = pH * poissonPmf(j, lamA);
        var tau = 1;
        if (i === 0 && j === 0) tau = 1 - lamH * lamA * rho;
        else if (i === 0 && j === 1) tau = 1 + lamH * rho;
        else if (i === 1 && j === 0) tau = 1 + lamA * rho;
        else if (i === 1 && j === 1) tau = 1 - rho;
        p = Math.max(0, p * tau);
        mat[i][j] = p;
        sum += p;
      }
    }
    if (sum > 0) {
      for (var r = 0; r <= N; r++) {
        for (var c = 0; c <= N; c++) mat[r][c] /= sum;
      }
    }
    return mat;
  }

  function calcLambdas(m, params) {
    var lp = m.leagueProfile || {};
    var avgH = Math.max(0.6, safeNum(lp.avgHomeXg, 1.48));
    var avgA = Math.max(0.6, safeNum(lp.avgAwayXg, 1.25));

    var npUI = params.npxg;
    var hAtk = npUI.homeF, hDef = npUI.homeA;
    var aAtk = npUI.awayF, aDef = npUI.awayA;

    // Half-weight penalty xG calibration (default: each penalty = 0.50 xG over L10 sample)
    var hMeta = getTeamNpxgMeta(m.home, hAtk, hDef);
    var aMeta = getTeamNpxgMeta(m.away, aAtk, aDef);
    var penW = Math.max(0, Math.min(1.0, safeNum(npUI.penXgWeight, 0.5)));
    var hMatches = Math.max(5, safeNum(hMeta.matches, 10));
    var aMatches = Math.max(5, safeNum(aMeta.matches, 10));
    var hPenF = Math.max(0, safeNum(npUI.homePenF, safeNum(hMeta.penaltiesFor, 0)));
    var hPenA = Math.max(0, safeNum(npUI.homePenA, safeNum(hMeta.penaltiesAgainst, 0)));
    var aPenF = Math.max(0, safeNum(npUI.awayPenF, safeNum(aMeta.penaltiesFor, 0)));
    var aPenA = Math.max(0, safeNum(npUI.awayPenA, safeNum(aMeta.penaltiesAgainst, 0)));

    var hPenAddF = penW > 0 ? Math.min(0.40, (hPenF * penW) / hMatches) : 0;
    var hPenAddA = penW > 0 ? Math.min(0.40, (hPenA * penW) / hMatches) : 0;
    var aPenAddF = penW > 0 ? Math.min(0.40, (aPenF * penW) / aMatches) : 0;
    var aPenAddA = penW > 0 ? Math.min(0.40, (aPenA * penW) / aMatches) : 0;

    var hvs = (m.home && m.home.venueSplit) || {};
    var avs = (m.away && m.away.venueSplit) || {};
    var hasRealHv = hvs.matches == null || safeNum(hvs.matches, 1) > 0;
    var hasRealAv = avs.matches == null || safeNum(avs.matches, 1) > 0;
    var hVenueF = hasRealHv ? (hvs.npxgFor != null ? safeNum(hvs.npxgFor, hAtk) : (hvs.xgFor != null ? safeNum(hvs.xgFor, hAtk) : null)) : null;
    var hVenueA = hasRealHv ? (hvs.npxgAgainst != null ? safeNum(hvs.npxgAgainst, hDef) : (hvs.xgAgainst != null ? safeNum(hvs.xgAgainst, hDef) : null)) : null;
    var aVenueF = hasRealAv ? (avs.npxgFor != null ? safeNum(avs.npxgFor, aAtk) : (avs.xgFor != null ? safeNum(avs.xgFor, aAtk) : null)) : null;
    var aVenueA = hasRealAv ? (avs.npxgAgainst != null ? safeNum(avs.npxgAgainst, aDef) : (avs.xgAgainst != null ? safeNum(avs.xgAgainst, aDef) : null)) : null;

    var usePureL10 = npUI.blendMode === "pure_l10";
    var hasHvF = !usePureL10 && hVenueF !== null;
    var hasHvA = !usePureL10 && hVenueA !== null;
    var hasAvF = !usePureL10 && aVenueF !== null;
    var hasAvA = !usePureL10 && aVenueA !== null;

    var hvAtk = (hasHvF ? (0.65 * hAtk + 0.35 * hVenueF) : hAtk) + hPenAddF;
    var hvDef = (hasHvA ? (0.65 * hDef + 0.35 * hVenueA) : hDef) + hPenAddA;
    var avAtk = (hasAvF ? (0.65 * aAtk + 0.35 * aVenueF) : aAtk) + aPenAddF;
    var avDef = (hasAvA ? (0.65 * aDef + 0.35 * aVenueA) : aDef) + aPenAddA;

    // Baseline-normalized Dixon-Coles attack/defense strengths (prevents inverted home/away bias)
    var leagueAvg = (avgH + avgA) / 2;
    var baseHAtk = hasHvF ? (0.65 * leagueAvg + 0.35 * avgH) : leagueAvg;
    var baseADef = hasAvA ? (0.65 * leagueAvg + 0.35 * avgH) : leagueAvg;
    var baseAAtk = hasAvF ? (0.65 * leagueAvg + 0.35 * avgA) : leagueAvg;
    var baseHDef = hasHvA ? (0.65 * leagueAvg + 0.35 * avgA) : leagueAvg;

    var lamH = (hvAtk / baseHAtk) * (avDef / baseADef) * avgH;
    var lamA = (avAtk / baseAAtk) * (hvDef / baseHDef) * avgA;

    var ha = m.homeAdvantageAnalysis || {};
    var openAdj = safeNum(m.tacticalOpennessAdj, 0);
    var ctx = params.contextFactors || {};
    var hFatRaw = safeNum(m.home && m.home.schedule && m.home.schedule.fatigueAdj, 0);
    var aFatRaw = safeNum(m.away && m.away.schedule && m.away.schedule.fatigueAdj, 0);
    // Avoid double-penalizing fatigue when Heavy Legs context switch is already active
    var hFat = (ctx.homeHeavyLegs && hFatRaw < 0) ? 0 : hFatRaw;
    var aFat = (ctx.awayHeavyLegs && aFatRaw < 0) ? 0 : aFatRaw;

    // Pre-scan active absentPlayers attacking drop to prevent double-counting injuries inside homeAtkAdj / awayAtkAdj
    var activeAbsAtkDropH = 0, activeAbsAtkDropA = 0;
    (m.absentPlayers || []).forEach(function (p) {
      if (!p || !p.active) return;
      var role = detectPlayerRole(p);
      if (role === "gk") return;
      var vorpMult = getVorpMultiplier(detectReplacementGrade(p));
      var roleFactor = role === "bench" ? 0.35 : 1.0;
      var effAtkD = safeNum(p.atkDelta, 0) * vorpMult * roleFactor;
      if (effAtkD < 0) {
        if (p.side === "home") activeAbsAtkDropH += effAtkD;
        else activeAbsAtkDropA += effAtkD;
      }
    });

    var haSummaryStr = String(ha.summary || "");
    var haMentionsInjury = /傷|缺陣|缺席|停賽|殘陣|傷兵|少咗|核心缺/.test(haSummaryStr);
    var rawHomeAtkAdj = Math.max(-0.18, Math.min(0.18, safeNum(ha.homeAtkAdj, 0)));
    var rawAwayAtkAdj = Math.max(-0.18, Math.min(0.18, safeNum(ha.awayAtkAdj, 0)));
    var effHomeAtkAdj = rawHomeAtkAdj;
    var effAwayAtkAdj = rawAwayAtkAdj;
    var injOverlapGuarded = false;

    if (activeAbsAtkDropH <= -0.06 && rawHomeAtkAdj < 0) {
      effHomeAtkAdj = haMentionsInjury ? Math.max(-0.02, rawHomeAtkAdj * 0.25) : Math.max(-0.04, rawHomeAtkAdj * 0.5);
      if (Math.abs(effHomeAtkAdj - rawHomeAtkAdj) > 0.005) injOverlapGuarded = true;
    }
    if (activeAbsAtkDropA <= -0.06 && rawAwayAtkAdj < 0) {
      effAwayAtkAdj = haMentionsInjury ? Math.max(-0.02, rawAwayAtkAdj * 0.25) : Math.max(-0.04, rawAwayAtkAdj * 0.5);
      if (Math.abs(effAwayAtkAdj - rawAwayAtkAdj) > 0.005) injOverlapGuarded = true;
    }

    lamH *= (1 + effHomeAtkAdj + openAdj + hFat);
    lamA *= (1 + effAwayAtkAdj + openAdj + aFat);

    // v3.7 Peer-Tier high weight
    var pt = params.peerConfig;
    var hta = m.handicapTierAnalysis || {};
    var favIsHome = hta.favoriteSide !== "away";
    var effPeerScale = (pt.peerWeightPct / 35) * (pt.normalLineupOnly ? 1.0 : 0.5);

    if (effPeerScale > 0) {
      var favCov = safeNum(hta.favoriteVsUnderdogTier && hta.favoriteVsUnderdogTier.coverPct, 50);
      var dogHold = safeNum(hta.underdogVsFavoriteTier && hta.underdogVsFavoriteTier.holdPct, 50);
      var favAdj = ((favCov - 50) / 100) * 0.16;
      var dogAdj = ((dogHold - 50) / 100) * 0.12;

      if (pt.favBusBreak === "strong") favAdj += 0.06;
      else if (pt.favBusBreak === "weak") favAdj -= 0.07;

      if (pt.dogStance === "park_bus") { favAdj -= 0.07; dogAdj -= 0.05; }
      else if (pt.dogStance === "counter_threat") { favAdj -= 0.03; dogAdj += 0.06; }
      else if (pt.dogStance === "open_fight") { favAdj += 0.08; dogAdj += 0.04; }

      var clampedFavMult = Math.max(0.84, Math.min(1.18, 1 + favAdj * effPeerScale));
      var clampedDogMult = Math.max(0.84, Math.min(1.18, 1 + dogAdj * effPeerScale));
      if (favIsHome) { lamH *= clampedFavMult; lamA *= clampedDogMult; }
      else { lamA *= clampedFavMult; lamH *= clampedDogMult; }
    }

    // v3.7 Time-Decayed H2H
    var decayedH2H = calcDecayedH2H(m);
    if (decayedH2H.totalRawWeight > 0 && pt.h2hMaxWeightPct > 0) {
      var wH2h = (pt.h2hMaxWeightPct / 100) * Math.min(1, decayedH2H.totalRawWeight / 1.5);
      var gdShift = Math.max(-0.10, Math.min(0.10, decayedH2H.weightedHomeGd * 0.14 * wH2h));
      lamH *= (1 + gdShift);
      lamA *= (1 - gdShift);
    }

    // Absent Players & Replacement VORP
    var htBenchMultH = 1.0, htBenchMultA = 1.0;
    var hasActiveWeakGkH = false, hasActiveWeakGkA = false;

    (m.absentPlayers || []).forEach(function (p) {
      if (!p || !p.active) return;
      var role = detectPlayerRole(p);
      var grade = detectReplacementGrade(p);
      var vorpMult = getVorpMultiplier(grade);
      var atkD = safeNum(p.atkDelta, 0) * vorpMult;
      var defD = safeNum(p.defDelta, 0) * vorpMult;

      if (role === "bench") {
        if (p.side === "home") {
          lamH *= (1 + atkD * 0.35); lamA *= (1 + defD * 0.35);
          htBenchMultH *= (1 + atkD * 0.65); htBenchMultA *= (1 + defD * 0.65);
        } else {
          lamA *= (1 + atkD * 0.35); lamH *= (1 + defD * 0.35);
          htBenchMultA *= (1 + atkD * 0.65); htBenchMultH *= (1 + defD * 0.65);
        }
      } else if (role === "gk") {
        var gkPen = 0;
        if (grade === "equal") gkPen = 0.01;
        else if (grade === "cliff") gkPen = Math.max(0.14, defD);
        else gkPen = Math.max(0.08, defD);

        if (grade !== "equal") {
          if (p.side === "home") hasActiveWeakGkH = true;
          else hasActiveWeakGkA = true;
        }
        if (p.side === "home") lamA *= (1 + gkPen);
        else lamH *= (1 + gkPen);
      } else {
        if (p.side === "home") { lamH *= (1 + atkD); lamA *= (1 + defD); }
        else { lamA *= (1 + atkD); lamH *= (1 + defD); }
      }
    });

    if (ctx.homeGk === "backup_weak" && !hasActiveWeakGkH) lamA *= 1.12;
    else if (ctx.homeGk === "super") lamA *= 0.90;

    if (ctx.awayGk === "backup_weak" && !hasActiveWeakGkA) lamH *= 1.12;
    else if (ctx.awayGk === "super") lamH *= 0.90;

    if (ctx.homeLookahead) lamH *= 0.95;
    if (ctx.awayLookahead) lamA *= 0.95;

    if (ctx.homeHeavyLegs) { lamH *= 0.96; lamA *= 1.05; }
    if (ctx.awayHeavyLegs) { lamA *= 0.96; lamH *= 1.05; }

    if (ctx.relocatedHome) { lamH *= 0.94; lamA *= 1.04; }
    if (ctx.homeZeroDm) lamA *= 1.14;
    if (ctx.awayZeroDm) lamH *= 1.14;

    var weatherNorm = normalizeWeather(ctx.weather);
    if (weatherNorm === "cold_snow") { lamH *= 0.88; lamA *= 0.88; }
    else if (weatherNorm === "heavy_rain") { lamH *= 0.96; lamA *= 0.96; }

    var anchorPct = safeNum(params.anchorWeightPct, 30) / 100;
    var ext = m.externalOdds || {};
    var extDevig = calcDevig1x2(ext.homeWin, ext.draw, ext.awayWin);
    if (anchorPct > 0 && extDevig) {
      var totLam = lamH + lamA;
      var extShareH = (extDevig.pH + 0.5 * extDevig.pD);
      var curShareH = lamH / Math.max(0.01, totLam);
      var blendedShareH = curShareH * (1 - anchorPct) + extShareH * anchorPct;
      lamH = totLam * Math.max(0.12, Math.min(0.88, blendedShareH));
      lamA = totLam * Math.max(0.12, Math.min(0.88, 1 - blendedShareH));
    }

    lamH = Math.max(0.15, Math.min(5.5, lamH));
    lamA = Math.max(0.15, Math.min(5.5, lamA));

    var tempoAdj = safeNum(m.firstHalfAnalysis && m.firstHalfAnalysis.tempoAdj, 0);
    var h1Norm = normalizeFirstHalfPair(m.home && m.home.firstHalf);
    var a1Norm = normalizeFirstHalfPair(m.away && m.away.firstHalf);
    var htAutoNormalized = !!(h1Norm.autoConverted || a1Norm.autoConverted);
    var htLamH = lamH * 0.44;
    var htLamA = lamA * 0.44;
    if (h1Norm.valid && a1Norm.valid) {
      htLamH = 0.65 * (lamH * 0.44) + 0.35 * ((h1Norm.gf + a1Norm.ga) / 2);
      htLamA = 0.65 * (lamA * 0.44) + 0.35 * ((a1Norm.gf + h1Norm.ga) / 2);
    }
    htLamH *= (1 + tempoAdj) * htBenchMultH;
    htLamA *= (1 + tempoAdj) * htBenchMultA;
    if (weatherNorm === "cold_snow") { htLamH *= 0.94; htLamA *= 0.94; }
    else if (weatherNorm === "heavy_rain") { htLamH *= 0.97; htLamA *= 0.97; }

    return {
      lambdaH: lamH,
      lambdaA: lamA,
      htLambdaH: Math.max(0.08, Math.min(3.0, htLamH)),
      htLambdaA: Math.max(0.08, Math.min(3.0, htLamA)),
      rho: safeNum(lp.rho, -0.05),
      extDevig: extDevig,
      npxgUsed: Object.assign({}, npUI, {
        penXgWeight: penW,
        homePenF: hPenF, homePenA: hPenA, awayPenF: aPenF, awayPenA: aPenA,
        homeMatches: hMatches, awayMatches: aMatches,
        hPenAddF: hPenAddF, hPenAddA: hPenAddA, aPenAddF: aPenAddF, aPenAddA: aPenAddA,
        effHomeF: hAtk + hPenAddF, effHomeA: hDef + hPenAddA,
        effAwayF: aAtk + aPenAddF, effAwayA: aDef + aPenAddA
      }),
      peerConfig: pt,
      decayedH2H: decayedH2H,
      htAutoNormalized: htAutoNormalized,
      injOverlapGuarded: injOverlapGuarded
    };
  }

  function computeGoalDistribution(ftMat) {
    var buckets = [0, 0, 0, 0, 0, 0]; // 0, 1, 2, 3, 4, 5+
    var N = ftMat.length - 1;
    for (var i = 0; i <= N; i++) {
      for (var j = 0; j <= N; j++) {
        var g = i + j;
        var idx = g >= 5 ? 5 : g;
        buckets[idx] += ftMat[i][j];
      }
    }
    return [
      { label: "0 球", p: buckets[0] },
      { label: "1 球", p: buckets[1] },
      { label: "2 球", p: buckets[2] },
      { label: "3 球", p: buckets[3] },
      { label: "4 球", p: buckets[4] },
      { label: "5+ 球", p: buckets[5] }
    ];
  }

  function computeHtFtMatrix(htMat, lamH, lamA, htLamH, htLamA, rho) {
    var shLamH = Math.max(0.05, lamH - htLamH);
    var shLamA = Math.max(0.05, lamA - htLamA);
    var shMat = buildScoreMatrix(shLamH, shLamA, rho * 0.5, 5);
    var N1 = htMat.length - 1;
    var N2 = shMat.length - 1;

    var map = {
      HH: 0, HD: 0, HA: 0,
      DH: 0, DD: 0, DA: 0,
      AH: 0, AD: 0, AA: 0
    };

    for (var h1 = 0; h1 <= N1; h1++) {
      for (var a1 = 0; a1 <= N1; a1++) {
        var p1 = htMat[h1][a1];
        if (p1 < 1e-6) continue;
        var htRes = h1 > a1 ? "H" : (h1 === a1 ? "D" : "A");
        for (var h2 = 0; h2 <= N2; h2++) {
          for (var a2 = 0; a2 <= N2; a2++) {
            var p2 = shMat[h2][a2];
            if (p2 < 1e-6) continue;
            var fh = h1 + h2;
            var fa = a1 + a2;
            var ftRes = fh > fa ? "H" : (fh === fa ? "D" : "A");
            map[htRes + ftRes] += p1 * p2;
          }
        }
      }
    }

    var labels = [
      { code: "HH", label: "主 / 主", p: map.HH },
      { code: "DH", label: "和 / 主", p: map.DH },
      { code: "AH", label: "客 / 主", p: map.AH },
      { code: "HD", label: "主 / 和", p: map.HD },
      { code: "DD", label: "和 / 和", p: map.DD },
      { code: "AD", label: "客 / 和", p: map.AD },
      { code: "HA", label: "主 / 客", p: map.HA },
      { code: "DA", label: "和 / 客", p: map.DA },
      { code: "AA", label: "客 / 客", p: map.AA }
    ];
    var sorted = labels.slice().sort(function (a, b) { return b.p - a.p; });
    return { items: labels, sorted: sorted };
  }

  function evaluateScoreSettlement(i, j, ahLine, ouLine, homeTeam, awayTeam) {
    function evalSub(type, line, side) {
      if (line == null || !Number.isFinite(line)) return null;
      var frac = Math.round((Math.abs(line) % 1) * 100);
      var subLines = (frac === 25 || frac === 75) ? [line - 0.25, line + 0.25] : [line];
      var res = 0;
      subLines.forEach(function (sl) {
        var margin = type === "ah"
          ? (side === "home" ? ((i + sl) - j) : ((j - sl) - i))
          : (side === "over" ? ((i + j) - sl) : (sl - (i + j)));
        if (margin > 1e-6) res += 1;
        else if (margin < -1e-6) res -= 1;
      });
      var avg = res / subLines.length;
      if (avg > 0.75) return { text: "全贏", cls: "pill-emerald" };
      if (avg > 0.25) return { text: "贏半", cls: "pill-cyan" };
      if (Math.abs(avg) <= 0.25) return { text: "走盤", cls: "pill-amber" };
      if (avg < -0.75) return { text: "全輸", cls: "pill-rose" };
      return { text: "輸半", cls: "pill-rose" };
    }

    var resText = i > j ? (homeTeam + " 勝") : (i === j ? "和局" : (awayTeam + " 勝"));
    return {
      resultText: resText,
      totalGoals: i + j,
      ahHome: evalSub("ah", ahLine, "home"),
      ahAway: evalSub("ah", ahLine, "away"),
      ouOver: evalSub("ou", ouLine, "over"),
      ouUnder: evalSub("ou", ouLine, "under")
    };
  }

  function generateMatchScript(m, pH, pD, pA, lamH, lamA, topScore, pBtts, pO25, htFt, oddsMech) {
    var totLam = lamH + lamA;
    var favText = "";
    var diff = Math.abs(pH - pA);
    if (diff < 0.08) {
      favText = "雙方實力極度接近（勝率差不足 8%），屬膠著五五波格局，和局或一球上落機會最高";
    } else if (pH > pA) {
      favText = pH >= 0.56
        ? ("主隊 " + m.homeTeam + " 具備明顯主場壓制力（勝率 " + (pH * 100).toFixed(1) + "%）")
        : ("主隊 " + m.homeTeam + " 稍佔上風（勝率 " + (pH * 100).toFixed(1) + "%），但 " + m.awayTeam + " 具搶分牽制力");
    } else {
      favText = pA >= 0.56
        ? ("客隊 " + m.awayTeam + " 實力佔優（客勝率 " + (pA * 100).toFixed(1) + "%），客場搶分能力強")
        : ("客隊 " + m.awayTeam + " 略佔優勢（客勝率 " + (pA * 100).toFixed(1) + "%），主隊仍具反抗空間");
    }

    var tempoText = totLam >= 3.05
      ? ("預期總入球達 " + totLam.toFixed(2) + " 球，節奏偏快易見對攻（大2.5機率 " + (pO25 * 100).toFixed(0) + "%）")
      : (totLam <= 2.35
        ? ("預期總入球僅 " + totLam.toFixed(2) + " 球，節奏緊湊偏防守消耗戰（細2.5機率 " + ((1 - pO25) * 100).toFixed(0) + "%）")
        : ("預期總入球 " + totLam.toFixed(2) + " 球屬標準節奏，雙方入球機率 " + (pBtts * 100).toFixed(0) + "%"));

    var topHtFt = htFt && htFt.sorted && htFt.sorted[0] ? htFt.sorted[0] : null;
    var pathText = topHtFt
      ? ("最可能半全場劇本為「" + topHtFt.label + "」（" + (topHtFt.p * 100).toFixed(1) + "%），最熱波膽 " + topScore.label + "。")
      : ("最熱波膽 " + topScore.label + "。");

    var marketHint = "";
    if (oddsMech && oddsMech.finalSide === "home") marketHint = " 歐亞解盤同時偏撐主隊 " + m.homeTeam + "。";
    else if (oddsMech && oddsMech.finalSide === "away") marketHint = " 歐亞解盤同時偏撐客隊 " + m.awayTeam + "。";

    return favText + "；" + tempoText + "。" + pathText + marketHint;
  }

  // -------------------------------------------------------------------------
  // Market EV & Kelly Evaluation
  // -------------------------------------------------------------------------
  function evalMarketDistribution(matrix, type, line, side, hkjcOdds, bankroll, kFrac) {
    var N = matrix.length - 1;
    var frac = Math.round((Math.abs(line) % 1) * 100);
    var subLines = (frac === 25 || frac === 75) ? [line - 0.25, line + 0.25] : [line];

    var pFW = 0, pHW = 0, pP = 0, pHL = 0, pFL = 0;

    for (var i = 0; i <= N; i++) {
      for (var j = 0; j <= N; j++) {
        var prob = matrix[i][j];
        if (prob <= 0) continue;
        var totalRes = 0;
        subLines.forEach(function (sl) {
          var margin = type === "ah"
            ? (side === "home" ? ((i + sl) - j) : ((j - sl) - i))
            : (side === "over" ? ((i + j) - sl) : (sl - (i + j)));
          if (margin > 1e-6) totalRes += 1;
          else if (margin < -1e-6) totalRes -= 1;
        });
        var avgRes = totalRes / subLines.length;
        if (avgRes > 0.75) pFW += prob;
        else if (avgRes > 0.25) pHW += prob;
        else if (Math.abs(avgRes) <= 0.25) pP += prob;
        else if (avgRes < -0.75) pFL += prob;
        else pHL += prob;
      }
    }

    var cashWinMass = pFW + 0.5 * pHW;
    var cashLossMass = pFL + 0.5 * pHL;
    var isAh75 = (type === "ah" && frac === 75);
    var quarterRuleMode = null;
    var winMass = cashWinMass;
    var lossMass = cashLossMass;

    // Practical .75 AH rule:
    // - Giving .75 (e.g. -0.75): half-win still profits without losing -> count as win
    // - Receiving .75 (e.g. +0.75): half-loss still loses money -> count as loss
    if (isAh75 && pHW > 0 && pHL === 0) {
      quarterRuleMode = "half_win_as_win";
      winMass = pFW + pHW;
      lossMass = pFL;
    } else if (isAh75 && pHL > 0 && pHW === 0) {
      quarterRuleMode = "half_loss_as_loss";
      winMass = pFW;
      lossMass = pFL + pHL;
    }

    var denom = winMass + lossMass;
    var effWinRate = denom > 0 ? (winMass / denom) : 0.5;
    var fairOdds = effWinRate > 0.005 ? (1 / effWinRate) : 99.0;

    var odds = (hkjcOdds && hkjcOdds > 1.01) ? Number(hkjcOdds) : null;
    var ev = null;
    var cashEv = null;
    var kellyStake = 0;
    if (odds !== null) {
      var b = odds - 1;
      cashEv = cashWinMass * b - cashLossMass;
      ev = winMass * b - lossMass;
      if (ev > 0 && b > 0) {
        var payoutScale = quarterRuleMode === "half_win_as_win"
          ? (cashWinMass / Math.max(0.01, winMass))
          : 1.0;
        var fullK = (ev / b) * payoutScale;
        var stakePct = Math.min(0.05, fullK * kFrac);
        kellyStake = bankroll * stakePct;
      }
    }

    return {
      type: type, line: line, side: side,
      pFullWin: pFW, pHalfWin: pHW, pPush: pP, pHalfLoss: pHL, pFullLoss: pFL,
      effWinRate: effWinRate, fairOdds: fairOdds, odds: odds, ev: ev, cashEv: cashEv,
      quarterRuleMode: quarterRuleMode, kellyStake: kellyStake
    };
  }

  // -------------------------------------------------------------------------
  // Confidence Index & 3-Track Decision Engine (100% v3.8 Faithful)
  // -------------------------------------------------------------------------
  function computeConfidenceIndex(status, winTrack, allTracks, pt, decayedH2H) {
    var rawScore = 30;
    var cand = winTrack ? winTrack.cand : null;
    var audit = winTrack ? winTrack.audit : null;
    var evalObj = winTrack ? winTrack.evalObj : null;

    if (!cand && allTracks.length) {
      var sorted = allTracks.filter(function (t) { return t.cand; }).sort(function (a, b) { return b.evalObj.score - a.evalObj.score; });
      if (sorted.length) {
        cand = sorted[0].cand;
        audit = sorted[0].audit;
        evalObj = sorted[0].evalObj;
      }
    }

    if (cand && evalObj && audit) {
      var baseScore = evalObj.score;
      var evBonus = cand.ev !== null ? Math.max(-18, Math.min(14, cand.ev * 160)) : -3;
      var peerBonus = (pt.normalLineupOnly && pt.peerWeightPct >= 25) ? 4 : -4;
      var cleanGateBonus = audit.contradictions.length === 0 ? 6 : (-10 * audit.contradictions.length);
      rawScore = Math.round(Math.max(12, Math.min(96, baseScore * 0.78 + evBonus + peerBonus + cleanGateBonus + 12)));
      if (status === "no-bet") rawScore = Math.min(44, rawScore);
      else if (status === "bet-cautious") rawScore = Math.min(74, Math.max(48, rawScore));
    }

    var starsCount = 1, grade = "D", tierLabel = "🚫 極低信心（觀望避坑）", stakeGuide = "觀望唔買 (0x)", strokeColor = "#fb7185";
    if (rawScore >= 85) {
      starsCount = 5; grade = "A+"; tierLabel = "🔥 極高信心（核心重錘）"; stakeGuide = "標準注 (1.0x 凱利)"; strokeColor = "#10b981";
    } else if (rawScore >= 72) {
      starsCount = 4; grade = "A"; tierLabel = "✅ 高信心（正路首選）"; stakeGuide = "穩健標準注 (0.8–1.0x)"; strokeColor = "#10b981";
    } else if (rawScore >= 58) {
      starsCount = 3; grade = "B"; tierLabel = "⚖️ 中等信心（審慎輕注）"; stakeGuide = "輕注試水 (0.5x)"; strokeColor = "#f59e0b";
    } else if (rawScore >= 45) {
      starsCount = 2; grade = "C"; tierLabel = "⚠️ 偏低信心（嚴控風險）"; stakeGuide = "極輕注或觀望 (≤0.25x)"; strokeColor = "#fb923c";
    }

    var stars = "★".repeat(starsCount) + "☆".repeat(5 - starsCount);
    var breakdown = [
      "有效勝率 " + (cand ? (cand.effWinRate * 100).toFixed(1) + "%" : "--"),
      "同級正選 " + (pt.normalLineupOnly ? pt.peerWeightPct + "%" : "未核實折半"),
      "往績衰減 " + (decayedH2H.items.length ? (decayedH2H.items.length + "場") : "無"),
      "矛盾閘門 " + (audit ? audit.contradictions.length + "項" : "--")
    ].join(" · ");

    return {
      score: rawScore, starsCount: starsCount, stars: stars, grade: grade,
      tierLabel: tierLabel, stakeGuide: stakeGuide, strokeColor: strokeColor, breakdown: breakdown
    };
  }

  function runDecisionEngine(m, ahHome, ahAway, ouOver, ouUnder, ahLine, ouLine, htCandidates, htContext, npxgUsed, pt, decayedH2H, oddsMech, ctx) {
    var globalWarnings = [];
    var ahAudit = { pros: [], cons: [], contradictions: [], uncertainty: 0, signalScore: 50 };
    var ouAudit = { pros: [], cons: [], contradictions: [], uncertainty: 0, signalScore: 50 };
    var htAudit = { pros: [], cons: [], contradictions: [], uncertainty: 0, signalScore: 54 };

    var lm = normalizeLineMovement(m);
    var stanceText = String(lm.stance || "") + " " + String(lm.summary || "");
    var hta = m.handicapTierAnalysis || {};
    var hFin = (m.home && m.home.finishing) || {};
    var aFin = (m.away && m.away.finishing) || {};

    function pickBetterList(list) {
      var valid = (list || []).filter(Boolean);
      if (!valid.length) return null;
      var priced = valid.filter(function (x) { return x.ev !== null; });
      if (priced.length) { priced.sort(function (a, b) { return b.ev - a.ev; }); return priced[0]; }
      valid.sort(function (a, b) { return b.effWinRate - a.effWinRate; });
      return valid[0];
    }

    var bestAH = pickBetterList([ahHome, ahAway]);
    var bestOU = pickBetterList([ouOver, ouUnder]);
    var bestHT = pickBetterList(htCandidates);

    if (!pt.normalLineupOnly) {
      globalWarnings.push("⚠️ 同級對手樣本未勾選「雙方正選陣容前提」：系統已自動將同級對手權重折半，避免受輪換／副選盃賽失真影響。");
    }

    var penW = safeNum(npxgUsed.penXgWeight, 0.5);
    var hPenCnt = safeNum(npxgUsed.homePenF, safeNum(m.home && m.home.npxgLast10 && m.home.npxgLast10.penaltiesFor, 0));
    var aPenCnt = safeNum(npxgUsed.awayPenF, safeNum(m.away && m.away.npxgLast10 && m.away.npxgLast10.penaltiesFor, 0));
    var hPenM = safeNum(npxgUsed.homeMatches, 10);
    var aPenM = safeNum(npxgUsed.awayMatches, 10);
    if (hPenCnt >= 3) {
      globalWarnings.push(penW > 0
        ? ("🎯 十二碼折算校準：" + m.homeTeam + " 近 " + hPenM + " 場獲判 " + hPenCnt + " 個十二碼，已按每球 " + penW.toFixed(2) + " xG 折算加回（場均 +" + safeNum(npxgUsed.hPenAddF, 0).toFixed(2) + " → 有效 xGF " + safeNum(npxgUsed.effHomeF, npxgUsed.homeF).toFixed(2) + "），兼顧造點能力與防灌水。")
        : ("🎯 十二碼灌水警示：" + m.homeTeam + " 近 " + hPenM + " 場獲判 " + hPenCnt + " 個十二碼，模型已完全剔除點球 xG，還原純運動戰威脅 (npxGF " + npxgUsed.homeF.toFixed(2) + ")。"));
    }
    if (aPenCnt >= 3) {
      globalWarnings.push(penW > 0
        ? ("🎯 十二碼折算校準：" + m.awayTeam + " 近 " + aPenM + " 場獲判 " + aPenCnt + " 個十二碼，已按每球 " + penW.toFixed(2) + " xG 折算加回（場均 +" + safeNum(npxgUsed.aPenAddF, 0).toFixed(2) + " → 有效 xGF " + safeNum(npxgUsed.effAwayF, npxgUsed.awayF).toFixed(2) + "），兼顧造點能力與防灌水。")
        : ("🎯 十二碼灌水警示：" + m.awayTeam + " 近 " + aPenM + " 場獲判 " + aPenCnt + " 個十二碼，模型已完全剔除點球 xG，還原純運動戰威脅 (npxGF " + npxgUsed.awayF.toFixed(2) + ")。"));
    }

    var activeAbs = (m.absentPlayers || []).filter(function (p) { return p && p.active; });
    var activeOutNonEqual = activeAbs.filter(function (p) { return detectPlayerRole(p) !== "bench" && detectReplacementGrade(p) !== "equal"; });
    var activeEqualSubs = activeAbs.filter(function (p) { return detectReplacementGrade(p) === "equal"; });
    var activeCliffHome = activeAbs.filter(function (p) { return p.side === "home" && detectReplacementGrade(p) === "cliff"; });
    var activeCliffAway = activeAbs.filter(function (p) { return p.side === "away" && detectReplacementGrade(p) === "cliff"; });
    var activeBenchAbs = activeAbs.filter(function (p) { return detectPlayerRole(p) === "bench"; });

    if (activeEqualSubs.length >= 1) {
      globalWarnings.push("🟢 替補平替修正：本仗有 " + activeEqualSubs.length + " 項主力缺陣／輪換已核實由「實力派平替」頂上（僅計 0.25x 落差，避免誤判削弱！）。");
    }
    if (activeOutNonEqual.length >= 2) {
      globalWarnings.push("實質降級缺陣達 " + activeOutNonEqual.length + " 人（已按 VORP 落差扣分），臨場磨合仍增波動。");
      ahAudit.uncertainty += 8;
      ouAudit.uncertainty += 6;
    }
    if (activeBenchAbs.length >= 1) {
      globalWarnings.push("🪑 5人換人制提醒：" + activeBenchAbs.length + " 項主力先列後備（僅全額扣上半場，提防下半場後備反殺！）。");
    }
    if (ctx.highCardRisk) {
      globalWarnings.push("🟥 嚴哨／高紅牌風險：平手或平半焦躁局極易被一張紅牌改寫全場，宜控注或轉睇半場／細波。");
      ahAudit.uncertainty += 12;
    }

    var peerWeightBoost = (pt.peerWeightPct / 35) * (pt.normalLineupOnly ? 1.0 : 0.5);

    // Track 1: FT AH
    if (bestAH) {
      var pickHome = bestAH.side === "home";
      var pickedTeam = pickHome ? m.homeTeam : m.awayTeam;
      var pickFav = (ahLine < 0 && pickHome) || (ahLine > 0 && !pickHome);
      var absAh = Math.abs(ahLine);

      var openH = lm.opening && lm.opening.homeWin;
      var closeH = lm.closing && lm.closing.homeWin;
      var openA = lm.opening && lm.opening.awayWin;
      var closeA = lm.closing && lm.closing.awayWin;
      var bookieHome = (!/不看好主|未看好主/.test(stanceText) && /看好主|偏主|挺主/.test(stanceText)) || (openH && closeH && closeH < openH * 0.94);
      var bookieAway = (!/不看好客|未看好客/.test(stanceText) && /看好客|偏客|挺客/.test(stanceText)) || (openA && closeA && closeA < openA * 0.94);
      var pickedDropPct = pickHome
        ? (openH && closeH ? ((openH - closeH) / openH) * 100 : 0)
        : (openA && closeA ? ((openA - closeA) / openA) * 100 : 0);

      if (pickedDropPct >= 18) {
        ahAudit.cons.push("🚧 急跌過熱熔斷：" + pickedTeam + " 賠率單邊急跌 " + pickedDropPct.toFixed(0) + "%，切忌高位接火棒！");
        ahAudit.uncertainty += 18; ahAudit.signalScore -= 14;
      } else if ((pickHome && bookieAway) || (!pickHome && bookieHome)) {
        ahAudit.contradictions.push("莊家資金反向矛盾：模型揀 " + pickedTeam + "，但主流莊家資金明顯壓向對面。");
        ahAudit.uncertainty += 24; ahAudit.signalScore -= 20;
      } else if ((pickHome && bookieHome) || (!pickHome && bookieAway)) {
        ahAudit.pros.push("莊家初尾盤資金流向溫和一致支持 " + pickedTeam + "。");
        ahAudit.signalScore += 15;
      }

      if (oddsMech) {
        var pickedSideStr = pickHome ? "home" : "away";
        var lat = oddsMech.effectiveLateral;
        if ((pickHome && lat === "lower_payout_home") || (!pickHome && lat === "lower_payout_away")) {
          ahAudit.pros.push("⚖️ 歐亞橫向加持（優先裁決）：實盤水位比終賠折算低一級，莊家主動降低 " + pickedTeam + " 賠付！");
          ahAudit.signalScore += 14;
        } else if ((pickHome && lat === "overheat_home") || (!pickHome && lat === "overheat_away")) {
          ahAudit.contradictions.push("🚨 歐亞橫向「大熱必死」熔斷：" + pickedTeam + " 實盤比終賠折算過熱（低兩級或多開盤），切忌接火棒！");
          ahAudit.uncertainty += 22; ahAudit.signalScore -= 20;
        } else if ((pickHome && lat === "overheat_away") || (!pickHome && lat === "overheat_home")) {
          ahAudit.pros.push("🔥 對立面觸發歐亞橫向「大熱必死」，反手力撐冷方 " + pickedTeam + "（信冷不信熱）！");
          ahAudit.signalScore += 14;
        } else if ((pickHome && lat === "lower_payout_away") || (!pickHome && lat === "lower_payout_home")) {
          ahAudit.cons.push("⚖️ 歐亞橫向逆勢：莊家正針對對立面降低賠付（實盤比終賠折算低一級），宜審慎。");
          ahAudit.uncertainty += 12; ahAudit.signalScore -= 10;
        }

        if (oddsMech.longLatConflict) {
          globalWarnings.push("⚖️ 縱橫解盤衝突裁決：初→終縱向與終盤 vs 終賠橫向結論相反 → 依 v3.8 鐵律強制以「橫向（終盤 vs 終賠）」為準！");
        }
        if (oddsMech.lineOddsConflict) {
          globalWarnings.push("🧭 盤賠背離裁決：盤口變化與歐賠變化方向不一致 → 依 v3.8 鐵律強制「信盤口，不信賠率」！");
        }

        if (oddsMech.latSide === "neutral") {
          if (oddsMech.effectiveHeat === "heat_success" && oddsMech.ui.hotTeam === pickedSideStr) {
            ahAudit.cons.push("🔥 縱向造熱成功警號：" + pickedTeam + " 受熱升盤／降水，依「信冷不信熱」易出非受熱方。");
            ahAudit.uncertainty += 14; ahAudit.signalScore -= 12;
          } else if (oddsMech.effectiveHeat === "heat_fail" && oddsMech.ui.hotTeam === pickedSideStr) {
            ahAudit.pros.push("🛡️ 縱向阻盤訊號：" + pickedTeam + " 造熱不成功（升水／降盤阻買），反撐受熱方打出！");
            ahAudit.signalScore += 10;
          }
        }

        if (oddsMech.effectiveHeat === "mid_water_danger" || oddsMech.isMidWater) {
          ahAudit.cons.push("⚠️ 中水僵局警示：亞盤兩邊停於中水（既不誘又不阻），走勢極具欺騙性，風險偏高！");
          ahAudit.uncertainty += 10;
        }

        if (oddsMech.ui.linePattern === "jump_both_up") {
          if (pickFav) {
            ahAudit.pros.push("⚡ 跳躍升盤上下盤同變（信升不信降）：上盤風險大降、下盤風險大增，利好上盤！");
            ahAudit.signalScore += 10;
          } else {
            ahAudit.cons.push("⚡ 跳躍升盤上下盤同變（信升不信降）：下盤風險大增，博受讓宜控注。");
            ahAudit.uncertainty += 10;
          }
        } else if (oddsMech.ui.linePattern === "jump_both_down") {
          if (!pickFav) {
            ahAudit.pros.push("⚡ 跳躍降盤上下盤同變：下盤風險大降、上盤信心動搖，利好受讓方！");
            ahAudit.signalScore += 10;
          } else {
            ahAudit.cons.push("⚡ 跳躍降盤上下盤同變：上盤風險大增，追上盤宜審慎。");
            ahAudit.uncertainty += 10;
          }
        }

        if (oddsMech.euroConv && oddsMech.euroConv.smallSharpBooks && oddsMech.euroConv.smallSharpBooks.length > 0) {
          ahAudit.pros.push("🏢 信小不信大：已核實 " + oddsMech.euroConv.smallSharpBooks.length + " 間中小公司態度鮮明（剔除 <86% 低返還小莊）。");
        }
      }

      if (peerWeightBoost > 0 && ahLine !== 0) {
        if (pickFav) {
          if (pt.favBusBreak === "weak" && (pt.dogStance === "park_bus" || pt.dogStance === "counter_threat")) {
            ahAudit.contradictions.push("⚔️ 同級正選作戰取態相剋（高權重）：強隊破密集能力弱，遇上弱隊" + (pt.dogStance === "park_bus" ? "死守鐵桶" : "縮後反擊具反抗力") + "，穿盤風險極高！");
            ahAudit.uncertainty += Math.round(18 * peerWeightBoost);
            ahAudit.signalScore -= Math.round(18 * peerWeightBoost);
          } else if (pt.favBusBreak === "strong" && pt.dogStance === "open_fight") {
            ahAudit.pros.push("⚔️ 同級正選作戰取態大順（高權重）：強隊破陣穿盤力強，遇上弱隊對攻硬拚極易淨勝穿盤！");
            ahAudit.signalScore += Math.round(18 * peerWeightBoost);
          } else if (pt.favBusBreak === "strong") {
            ahAudit.pros.push("🔨 強隊面對類似排陣具備破密集穿盤能力（同級正選高權重加持）。");
            ahAudit.signalScore += Math.round(12 * peerWeightBoost);
          }
        } else {
          if (pt.dogStance === "counter_threat" && pt.favBusBreak === "weak") {
            ahAudit.pros.push("🛡️ 同級正選取態完美加持（高權重）：受讓方具反抗反擊力，兼且強隊破密集乏力，極利守盤！");
            ahAudit.signalScore += Math.round(20 * peerWeightBoost);
          } else if (pt.dogStance === "park_bus" && pt.favBusBreak !== "strong") {
            ahAudit.pros.push("🛡️ 受讓方對強敵採死守鐵桶陣，強隊難以輕鬆撕開防線（高權重加持守盤）。");
            ahAudit.signalScore += Math.round(14 * peerWeightBoost);
          } else if (pt.dogStance === "open_fight" && pt.favBusBreak === "strong") {
            ahAudit.contradictions.push("⚔️ 同級正選取態高危（高權重）：受讓方遇強敵硬拚易崩盤，撞正強隊破陣力強，守盤極危！");
            ahAudit.uncertainty += Math.round(18 * peerWeightBoost);
            ahAudit.signalScore -= Math.round(16 * peerWeightBoost);
          }
        }
      }

      if (hta.lean && ahLine !== 0 && peerWeightBoost > 0) {
        var leanStr = String(hta.lean);
        var leanClass = classifyPeerTierLean(leanStr, ahLine);
        var leanFav = leanClass === "fav";
        var leanDog = leanClass === "dog";
        if ((pickFav && leanDog) || (!pickFav && leanFav)) {
          ahAudit.contradictions.push("同級正選盤路矛盾（高權重）：對等排名歷史穿盤／守盤傾向「" + leanStr + "」。");
          ahAudit.uncertainty += Math.round(24 * peerWeightBoost);
          ahAudit.signalScore -= Math.round(22 * peerWeightBoost);
        } else if ((pickFav && leanFav) || (!pickFav && leanDog)) {
          ahAudit.pros.push("同級正選穿盤／守盤往績高度一致支持（高權重 " + pt.peerWeightPct + "%：" + leanStr + "）。");
          ahAudit.signalScore += Math.round(22 * peerWeightBoost);
        }
      }

      if (decayedH2H.items.length && decayedH2H.leanSide !== "neutral" && pt.h2hMaxWeightPct > 0) {
        var h2hAgrees = (pickHome && decayedH2H.leanSide === "home") || (!pickHome && decayedH2H.leanSide === "away");
        if (h2hAgrees) {
          ahAudit.pros.push("⏳ 往績由近到遠加權溫和順向支持（上限 " + pt.h2hMaxWeightPct + "%：" + decayedH2H.summaryText + "）。");
          ahAudit.signalScore += Math.round(4 * (pt.h2hMaxWeightPct / 10));
        } else {
          ahAudit.cons.push("⏳ 近年往績加權略偏對面（已按遠近遞減降權至 " + pt.h2hMaxWeightPct + "% 上限）。");
          ahAudit.uncertainty += Math.round(4 * (pt.h2hMaxWeightPct / 10));
        }
      }

      var pickedCliffs = pickHome ? activeCliffHome : activeCliffAway;
      var oppCliffs = pickHome ? activeCliffAway : activeCliffHome;
      if (pickedCliffs.length >= 1) {
        ahAudit.cons.push("🔴 替補斷崖降級：" + pickedTeam + " 有 " + pickedCliffs.length + " 個位置出現客串／新丁硬頂（" + pickedCliffs.map(function (x) { return x.replacementName || x.name.split(" (")[0]; }).join("、") + "）！");
        ahAudit.uncertainty += 12 * pickedCliffs.length;
        ahAudit.signalScore -= 10 * pickedCliffs.length;
      } else if (oppCliffs.length >= 1) {
        ahAudit.pros.push("🔴 對手出現 " + oppCliffs.length + " 處斷崖級客串／新丁弱點，有利 " + pickedTeam + " 針對突破。");
        ahAudit.signalScore += 10;
      }

      var pickedLookahead = pickHome ? ctx.homeLookahead : ctx.awayLookahead;
      if (pickFav && absAh >= 1.0 && pickedLookahead) {
        ahAudit.contradictions.push("🚧 下場大戰留力閘門：" + pickedTeam + " 未來 3–5 日有爭冠／打吡硬仗，讓深盤 (-" + absAh + ") 極易領先收油！");
        ahAudit.uncertainty += 20; ahAudit.signalScore -= 16;
      }

      var pickedFin = pickHome ? hFin : aFin;
      var pickedL10Npxg = pickHome ? npxgUsed.homeF : npxgUsed.awayF;
      var isLowCreate = pickedL10Npxg < 1.35 || /創造力.*墊底|創造力.*包尾|創造力.*弱/.test(String(pickedFin.finishingTag || "") + " " + String(pickedFin.note || ""));
      if (pickFav && absAh >= 1.25 && isLowCreate) {
        ahAudit.contradictions.push("🚧 低 npxG 熱門破大巴閘門：" + pickedTeam + " 近10場非十二碼 npxGF 僅 " + pickedL10Npxg.toFixed(2) + "，純運動戰創造力偏弱難穿深盤！");
        ahAudit.uncertainty += 22; ahAudit.signalScore -= 18;
      }

      var pickedGk = pickHome ? ctx.homeGk : ctx.awayGk;
      var oppGk = pickHome ? ctx.awayGk : ctx.homeGk;
      if (pickedGk === "backup_weak") {
        ahAudit.cons.push("🧤 弱副選龍門警示：" + pickedTeam + " 派未經驗證／弱副選龍把關，防線容錯率大降。");
        ahAudit.uncertainty += 14; ahAudit.signalScore -= 12;
      } else if (pickedGk === "backup_proven") {
        ahAudit.pros.push("🧤 " + pickedTeam + " 雖換二號門將但經核實屬經驗強平替，無須過度恐慌。");
      }
      if (oppGk === "super" && pickFav) {
        ahAudit.cons.push("🧤 對手坐擁超神救險門神，穿盤難度大增。");
        ahAudit.uncertainty += 12; ahAudit.signalScore -= 10;
      } else if (pickedGk === "super" && !pickFav) {
        ahAudit.pros.push("🧤 受讓方坐擁超神救險門神，大幅提升守盤邊際。");
        ahAudit.signalScore += 12;
      }

      if (ctx.relocatedHome && pickHome) {
        ahAudit.cons.push("🏟️ 移師非慣常主場：" + m.homeTeam + " 失去熟悉主場優勢。");
        ahAudit.uncertainty += 14; ahAudit.signalScore -= 12;
      }

      var oppZeroDm = pickHome ? ctx.awayZeroDm : ctx.homeZeroDm;
      var pickedZeroDm = pickHome ? ctx.homeZeroDm : ctx.awayZeroDm;
      if (pickedZeroDm) {
        ahAudit.contradictions.push("🧩 中後場結構真空：" + pickedTeam + " 零純防中／雙中堅齊缺，中路極危！");
        ahAudit.uncertainty += 18; ahAudit.signalScore -= 16;
      } else if (oppZeroDm) {
        ahAudit.pros.push("🧩 對手出現零純防中／雙中堅真空，有利 " + pickedTeam + " 撕破防線。");
        ahAudit.signalScore += 12;
      }

      if ((pickHome && ctx.homeHeavyLegs) || (!pickHome && ctx.awayHeavyLegs)) {
        ahAudit.cons.push("⚡ 體能債警示：" + pickedTeam + " 近 5 日剛踢 120 分鐘或惡戰，下半場易掉速。");
        ahAudit.uncertainty += 10; ahAudit.signalScore -= 8;
      }

      if (absAh >= 2.25 && pickFav) {
        ahAudit.cons.push("超深讓盤（" + ahLine + "）需大勝多球先全贏，領先收油風險高。");
        ahAudit.uncertainty += 10; ahAudit.signalScore -= 8;
      }

      if (bestAH.quarterRuleMode === "half_win_as_win") {
        ahAudit.pros.push("🛡️ 讓 " + absAh + " 盤不敗收錢緩衝：全贏 " + (bestAH.pFullWin * 100).toFixed(1) + "% ＋ 贏半 " + (bestAH.pHalfWin * 100).toFixed(1) + "% = " + (bestAH.effWinRate * 100).toFixed(1) + "%（贏一半計作贏，毋須輸錢）。");
      } else if (bestAH.quarterRuleMode === "half_loss_as_loss" && bestAH.pHalfLoss >= 0.18) {
        var lossGoalMargin = Math.ceil(absAh);
        var totalLosePct = ((bestAH.pHalfLoss + bestAH.pFullLoss) * 100).toFixed(1);
        ahAudit.cons.push("⚠️ 受讓 +" + absAh + " 盤輸半高危：模型推算輸 " + lossGoalMargin + " 球（輸半）機率達 " + (bestAH.pHalfLoss * 100).toFixed(1) + "%，連全輸共 " + totalLosePct + "% 須蝕錢（已將輸半全額當輸計入）。");
        ahAudit.uncertainty += bestAH.pHalfLoss >= 0.24 ? 14 : 9;
        ahAudit.signalScore -= bestAH.pHalfLoss >= 0.24 ? 12 : 8;
      }

      if (bestAH.effWinRate < 0.53 && (bestAH.ev === null || bestAH.ev < 0.02)) {
        ahAudit.contradictions.push("模型有效勝率僅 " + (bestAH.effWinRate * 100).toFixed(1) + "%，欠安全邊際。");
        ahAudit.uncertainty += 20;
      } else if (bestAH.effWinRate >= 0.57) {
        ahAudit.pros.push("泊松模型去走盤有效勝率達 " + (bestAH.effWinRate * 100).toFixed(1) + "%。");
      }

      if (bestAH.ev !== null) {
        if (bestAH.ev <= 0) {
          ahAudit.contradictions.push("馬會讓球賠率錄得負期望值（EV " + (bestAH.ev * 100).toFixed(1) + "%）。");
          ahAudit.uncertainty += 30;
        } else if (bestAH.ev >= 0.04) {
          ahAudit.pros.push("馬會賠率具明確正價值（EV +" + (bestAH.ev * 100).toFixed(1) + "%）。");
          ahAudit.signalScore += 15;
        } else {
          ahAudit.pros.push("馬會賠率微具正值（EV +" + (bestAH.ev * 100).toFixed(1) + "%）。");
          ahAudit.signalScore += 6;
        }
      }
    }

    // Track 2: FT O/U
    if (bestOU) {
      var isOver = bestOU.side === "over";
      var openOu = lm.opening && lm.opening.ouLine;
      var closeOu = lm.closing && lm.closing.ouLine;
      var ouUp = openOu != null && closeOu != null && Number(closeOu) > Number(openOu);
      var ouDown = openOu != null && closeOu != null && Number(closeOu) < Number(openOu);

      if ((isOver && ouDown) || (!isOver && ouUp)) {
        ouAudit.contradictions.push("大小球盤口反向矛盾：莊家由 " + openOu + " 球調整至 " + closeOu + " 球。");
        ouAudit.uncertainty += 20; ouAudit.signalScore -= 16;
      } else if ((isOver && ouUp) || (!isOver && ouDown)) {
        ouAudit.pros.push("莊家大小球走勢（" + openOu + " → " + closeOu + "）與模型同步。");
        ouAudit.signalScore += 15;
      }

      if (peerWeightBoost > 0) {
        if (pt.dogStance === "park_bus") {
          if (!isOver) {
            ouAudit.pros.push("🛡️ 同級取態加持細波：弱隊對強敵傾向死守鐵桶，大幅壓低總入球。");
            ouAudit.signalScore += Math.round(12 * peerWeightBoost);
          } else if (pt.favBusBreak === "weak") {
            ouAudit.cons.push("🧱 弱隊死守＋強隊破密集乏力，買大球風險偏高。");
            ouAudit.uncertainty += Math.round(12 * peerWeightBoost);
          }
        } else if (pt.dogStance === "open_fight" && isOver) {
          ouAudit.pros.push("⚔️ 同級取態加持大波：弱隊遇強敵傾向對攻硬拚，易爆大比分。");
          ouAudit.signalScore += Math.round(10 * peerWeightBoost);
        }
      }

      if (normalizeWeather(ctx.weather) === "cold_snow") {
        if (isOver) { ouAudit.contradictions.push("❄️ 嚴寒／落雪熔斷：壓抑進攻節奏，切忌盲買大波！"); ouAudit.uncertainty += 22; ouAudit.signalScore -= 18; }
        else { ouAudit.pros.push("❄️ 嚴寒／落雪氣候壓慢節奏，強效加持細波！"); ouAudit.signalScore += 14; }
      }

      if (isOver && (ctx.homeZeroDm || ctx.awayZeroDm || ctx.homeGk === "backup_weak" || ctx.awayGk === "backup_weak")) {
        ouAudit.pros.push("🧩 防線出現零防中真空或弱副選龍門，提升大波入球機率。");
        ouAudit.signalScore += 12;
      }
      if (!isOver && (ctx.homeGk === "super" || ctx.awayGk === "super")) {
        ouAudit.pros.push("🧤 場上坐擁超神救險門神，提升細波安全邊際。");
        ouAudit.signalScore += 10;
      }
      if (isOver && (ctx.homeGk === "backup_proven" && ctx.awayGk === "backup_proven")) {
        ouAudit.cons.push("🧤 雙方雖轉副選龍門但均為經驗強平替，切忌當作漏斗龍盲追大球！");
        ouAudit.uncertainty += 8;
      }

      var hO25 = m.home && m.home.venueSplit && m.home.venueSplit.over25Pct;
      var aO25 = m.away && m.away.venueSplit && m.away.venueSplit.over25Pct;
      if (hO25 != null && aO25 != null && ouLine != null) {
        var avgO25 = (Number(hO25) + Number(aO25)) / 2;
        if (ouLine >= 2.25 && ouLine <= 2.75) {
          if ((isOver && avgO25 >= 60) || (!isOver && avgO25 <= 40)) {
            ouAudit.pros.push("主客場歷史大 2.5 球率（平均 " + avgO25.toFixed(0) + "%）支持此方向。");
            ouAudit.signalScore += 12;
          } else if ((isOver && avgO25 <= 35) || (!isOver && avgO25 >= 70)) {
            ouAudit.contradictions.push("主客場歷史大細率（平均 " + avgO25.toFixed(0) + "%）與目前方向相反。");
            ouAudit.uncertainty += 16; ouAudit.signalScore -= 12;
          }
        } else if (ouLine >= 3.0) {
          if (isOver && avgO25 >= 75) {
            ouAudit.pros.push("高球線（" + ouLine + " 球）獲兩隊極高歷史大 2.5 球率（平均 " + avgO25.toFixed(0) + "%）支持。");
            ouAudit.signalScore += 10;
          } else if (isOver && avgO25 <= 45) {
            ouAudit.contradictions.push("球線高達 " + ouLine + " 球，但兩隊大 2.5 球率僅 " + avgO25.toFixed(0) + "%，逆勢追深大球風險極高。");
            ouAudit.uncertainty += 16; ouAudit.signalScore -= 12;
          } else if (!isOver && avgO25 <= 45) {
            ouAudit.pros.push("高球線（" + ouLine + " 球）配合兩隊偏低大 2.5 球率（平均 " + avgO25.toFixed(0) + "%），有利細波。");
            ouAudit.signalScore += 12;
          } else if (!isOver && ouLine === 3.0 && avgO25 >= 82) {
            ouAudit.cons.push("兩隊歷史大 2.5 球率極高（平均 " + avgO25.toFixed(0) + "%），博細 3 球須提防入球大爆發。");
            ouAudit.uncertainty += 6;
          }
        } else if (ouLine <= 2.0) {
          if (isOver && avgO25 >= 50) {
            ouAudit.pros.push("低球線（" + ouLine + " 球）獲兩隊歷史大 2.5 球率（平均 " + avgO25.toFixed(0) + "%）支持大球。");
            ouAudit.signalScore += 10;
          } else if (isOver && avgO25 <= 25) {
            ouAudit.contradictions.push("兩隊屬極端鐵桶（大 2.5 球率僅 " + avgO25.toFixed(0) + "%），逆勢追大球風險偏高。");
            ouAudit.uncertainty += 14; ouAudit.signalScore -= 10;
          } else if (!isOver && avgO25 <= 30) {
            ouAudit.pros.push("低球線（" + ouLine + " 球）配合兩隊極低大 2.5 球率（平均 " + avgO25.toFixed(0) + "%），支持細波。");
            ouAudit.signalScore += 12;
          } else if (!isOver && avgO25 >= 55) {
            ouAudit.contradictions.push("球線低至 " + ouLine + " 球，但兩隊大 2.5 球率達 " + avgO25.toFixed(0) + "%，博低線細波風險高。");
            ouAudit.uncertainty += 16; ouAudit.signalScore -= 12;
          }
        }
      }

      if (bestOU.effWinRate < 0.53 && (bestOU.ev === null || bestOU.ev < 0.02)) {
        ouAudit.contradictions.push("模型有效勝率僅 " + (bestOU.effWinRate * 100).toFixed(1) + "%，屬五五波欠安全邊際。");
        ouAudit.uncertainty += 20;
      } else if (bestOU.effWinRate >= 0.57) {
        ouAudit.pros.push("泊松模型去走盤有效勝率達 " + (bestOU.effWinRate * 100).toFixed(1) + "%。");
      }

      if (bestOU.ev !== null) {
        if (bestOU.ev <= 0) {
          ouAudit.contradictions.push("馬會大小球賠率錄得負期望值（EV " + (bestOU.ev * 100).toFixed(1) + "%）。");
          ouAudit.uncertainty += 30;
        } else if (bestOU.ev >= 0.04) {
          ouAudit.pros.push("馬會賠率具明確正價值（EV +" + (bestOU.ev * 100).toFixed(1) + "%）。");
          ouAudit.signalScore += 15;
        } else {
          ouAudit.pros.push("馬會賠率微具正值（EV +" + (bestOU.ev * 100).toFixed(1) + "%）。");
          ouAudit.signalScore += 6;
        }
      }
    }

    // Track 3: Half-Time
    if (bestHT) {
      var h1 = (m.home && m.home.firstHalf) || {};
      var a1 = (m.away && m.away.firstHalf) || {};
      htAudit.pros.push("⏱️ 免疫下半場 5 人換人潮、留力收油與補時亂局。");

      if (bestHT.type === "ou") {
        var htIsOver = bestHT.side === "over";
        if (h1.over15Pct != null && a1.over15Pct != null) {
          var avg15 = (Number(h1.over15Pct) + Number(a1.over15Pct)) / 2;
          var avgCs = (safeNum(h1.cleanSheetPct, 50) + safeNum(a1.cleanSheetPct, 50)) / 2;
          if (!htIsOver && (avg15 <= 30 || avgCs >= 62)) {
            htAudit.pros.push("兩隊半場數據吻合細波（均半大1.5僅 " + avg15.toFixed(0) + "%、半零封 " + avgCs.toFixed(0) + "%）。");
            htAudit.signalScore += 16;
          } else if (htIsOver && avg15 >= 48) {
            htAudit.pros.push("兩隊開局活躍（均半大1.5達 " + avg15.toFixed(0) + "%）。");
            htAudit.signalScore += 14;
          } else if (htIsOver && avg15 <= 22) {
            htAudit.contradictions.push("兩隊屬慢熱鐵桶（均半大1.5僅 " + avg15.toFixed(0) + "%），逆勢買半大風險高。");
            htAudit.uncertainty += 20; htAudit.signalScore -= 16;
          }
        }
      }
      if (bestHT.effWinRate >= 0.58) {
        htAudit.pros.push("半場泊松有效勝率達 " + (bestHT.effWinRate * 100).toFixed(1) + "%。");
      } else if (bestHT.effWinRate < 0.53 && (bestHT.ev === null || bestHT.ev < 0.02)) {
        htAudit.contradictions.push("半場有效勝率僅 " + (bestHT.effWinRate * 100).toFixed(1) + "%，欠安全邊際。");
        htAudit.uncertainty += 18;
      }
      if (bestHT.ev !== null) {
        if (bestHT.ev <= 0) { htAudit.contradictions.push("馬會半場賠率錄得負 EV (" + (bestHT.ev * 100).toFixed(1) + "%)。"); htAudit.uncertainty += 30; }
        else if (bestHT.ev >= 0.04) { htAudit.pros.push("馬會半場具明確正 EV (+" + (bestHT.ev * 100).toFixed(1) + "%)。"); htAudit.signalScore += 15; }
        else { htAudit.pros.push("馬會半場微具正 EV (+" + (bestHT.ev * 100).toFixed(1) + "%)。"); htAudit.signalScore += 6; }
      }
    }

    function scoreTrack(cand, audit) {
      if (!cand) return { score: 0, playable: false, hasNegEv: false };
      var winPts = (cand.effWinRate - 0.5) * 160;
      var evPts = cand.ev !== null ? Math.max(-25, Math.min(28, cand.ev * 250)) : 0;
      var alignPts = (audit.signalScore - 50) * 0.45;
      var score = Math.round(Math.max(0, Math.min(100, 52 + winPts + evPts + alignPts - audit.uncertainty * 0.55)));
      var hasNegEv = cand.ev !== null && cand.ev <= 0;
      var playable = !hasNegEv && audit.uncertainty < 48 && score >= 56;
      return { score: score, playable: playable, hasNegEv: hasNegEv };
    }

    var ahEval = scoreTrack(bestAH, ahAudit);
    var ouEval = scoreTrack(bestOU, ouAudit);
    var htEval = scoreTrack(bestHT, htAudit);

    function fmtLabel(track, cand) {
      if (!cand) return "—";
      if (track === "ah") {
        var sd = cand.side === "home" ? (cand.line > 0 ? "+" + cand.line : "" + cand.line) : (-cand.line > 0 ? "+" + (-cand.line) : "" + (-cand.line));
        return "全場讓球：" + (cand.side === "home" ? m.homeTeam : m.awayTeam) + " (" + sd + ")";
      }
      if (track === "ou") return "全場大小球：" + (cand.side === "over" ? "大 " : "細 ") + cand.line + " 球";
      if (cand.type === "ah") {
        var hsd = cand.side === "home" ? (cand.line > 0 ? "+" + cand.line : "" + cand.line) : (-cand.line > 0 ? "+" + (-cand.line) : "" + (-cand.line));
        return "半場讓球：" + (cand.side === "home" ? m.homeTeam : m.awayTeam) + " (" + hsd + ")";
      }
      return "半場大小球：" + (cand.side === "over" ? "半大 " : "半細 ") + cand.line + " 球";
    }

    var ftHasAnyOdds = (bestAH && bestAH.ev !== null) || (bestOU && bestOU.ev !== null);
    var htHasOdds = !!(bestHT && bestHT.ev !== null);
    var tracks = [
      { key: "ah", name: "全場讓球", cand: bestAH, evalObj: ahEval, audit: ahAudit },
      { key: "ou", name: "全場大小球", cand: bestOU, evalObj: ouEval, audit: ouAudit },
      { key: "ht", name: "上半場焦點", cand: bestHT, evalObj: htEval, audit: htAudit }
    ];

    var playableTracks = tracks.filter(function (t) {
      if (!t.evalObj.playable) return false;
      if (t.key === "ht" && ftHasAnyOdds && !htHasOdds) return false;
      return true;
    });

    var status = "no-bet", winnerMarket = null, headline = "", reasoning = "", winTrackObj = null;
    if (!bestAH && !bestOU && !bestHT) {
      headline = "⏸️ 請輸入盤口以啟動三賽道實戰決策引擎";
      reasoning = "填入馬會讓球、大小球或半場盤口即可即時運算並套用同級正選高權重、往績衰減、近10場 npxG 與信心指數。";
    } else if (!playableTracks.length) {
      if (htEval.playable && !htHasOdds) {
        status = "bet-cautious";
        winnerMarket = "ht";
        winTrackObj = tracks[2];
        var htLbl = fmtLabel("ht", bestHT);
        headline = "⏱️ 全場兩線亮紅燈避坑 → 建議轉睇上半場：" + htLbl;
        reasoning = "全場讓球與大小球均觸發避坑閘門或負 EV，但「" + htLbl + "」在上半場賽道表現突出（有效勝率 " + (bestHT.effWinRate * 100).toFixed(1) + "%、公平賠 " + bestHT.fairOdds.toFixed(2) + "）。請填入馬會半場賠率確認正 EV 先落注！";
      } else {
        status = "no-bet";
        headline = "🚫 建議唔下注 (NO BET) — 觸發避坑閘門／數據矛盾或負 EV";
        var reasons = [];
        if (ahEval.hasNegEv && ouEval.hasNegEv) reasons.push("馬會全場讓球與大小球皆屬負期望值 (EV ≤ 0%)");
        if (ahAudit.contradictions.length) reasons.push("全場讓球觸發 " + ahAudit.contradictions.length + " 項矛盾／避坑閘門");
        if (ouAudit.contradictions.length) reasons.push("全場大小球觸發 " + ouAudit.contradictions.length + " 項矛盾／避坑閘門");
        if (!reasons.length) reasons.push("三條賽道綜合分未達安全邊際");
        reasoning = "經 v3.8 歐亞折算、造熱解盤、同級正選高權重與避坑閘門交叉審核：" + reasons.join("；") + "。寧缺毋濫，留力揀下一場高信心正路場次！";
      }
    } else {
      playableTracks.sort(function (a, b) { return b.evalObj.score - a.evalObj.score; });
      var win = playableTracks[0];
      winTrackObj = win;
      winnerMarket = win.key;
      var pickLbl = fmtLabel(win.key, win.cand);
      var hasOdds = win.cand.ev !== null;
      if (win.evalObj.score >= 70 && win.audit.uncertainty <= 22 && (!hasOdds || win.cand.ev >= 0.03)) {
        status = "bet-strong";
        headline = "✅ 首選推薦：" + pickLbl;
      } else {
        status = "bet-cautious";
        headline = "⚠️ 審慎首選（宜輕注／確認正選）：" + pickLbl;
      }
      var oddsTxt = hasOdds
        ? ("馬會賠率 " + win.cand.odds.toFixed(2) + "，錄得正價值 EV +" + (win.cand.ev * 100).toFixed(1) + "%（建議注碼 HK$" + Math.round(win.cand.kellyStake) + "）。")
        : ("（尚未填入馬會賠率，暫以模型有效勝率 " + (win.cand.effWinRate * 100).toFixed(1) + "% 及公平賠 " + win.cand.fairOdds.toFixed(2) + " 評估。）");
      var blockedOthers = tracks.filter(function (t) { return t.key !== win.key && !t.evalObj.playable && t.cand; });
      var blockedNote = blockedOthers.length
        ? ("同時成功避開 " + blockedOthers.map(function (b) { return b.name + "（" + (b.audit.contradictions[0] || "評分未達標") + "）"; }).join("；") + "。")
        : "";
      reasoning = "經歐亞折算解盤、同級正選高權重 (" + pt.peerWeightPct + "%)、往績衰減與近10場 npxG 校準後，「" + pickLbl + "」綜合贏面最高（評分 " + win.evalObj.score + "/100、有效勝率 " + (win.cand.effWinRate * 100).toFixed(1) + "%、不確定性 " + win.audit.uncertainty + "）。" + oddsTxt + blockedNote;
    }

    var confidence = computeConfidenceIndex(status, winTrackObj, tracks, pt, decayedH2H);

    return {
      status: status, winnerMarket: winnerMarket, headline: headline, reasoning: reasoning,
      confidence: confidence, oddsMech: oddsMech,
      bestAH: bestAH, bestOU: bestOU, bestHT: bestHT,
      ahEval: ahEval, ouEval: ouEval, htEval: htEval,
      ahAudit: ahAudit, ouAudit: ouAudit, htAudit: htAudit,
      htLabel: fmtLabel("ht", bestHT), htIsReferenceOnly: !!(htContext && htContext.isRefOnly),
      globalWarnings: globalWarnings
    };
  }

  // -------------------------------------------------------------------------
  // Unified Prediction Pipeline
  // -------------------------------------------------------------------------
  function runFullPrediction(m, params) {
    var lam = calcLambdas(m, params);
    var ftMat = buildScoreMatrix(lam.lambdaH, lam.lambdaA, lam.rho, 8);
    var htMat = buildScoreMatrix(lam.htLambdaH, lam.htLambdaA, lam.rho, 5);

    var pH = 0, pD = 0, pA = 0, pBtts = 0, pCsH = 0, pCsA = 0, pO25 = 0;
    var scores = [];
    for (var i = 0; i <= 8; i++) {
      for (var j = 0; j <= 8; j++) {
        var p = ftMat[i][j];
        if (i > j) pH += p; else if (i === j) pD += p; else pA += p;
        if (i > 0 && j > 0) pBtts += p;
        if (j === 0) pCsH += p;
        if (i === 0) pCsA += p;
        if (i + j >= 3) pO25 += p;
        if (i <= 5 && j <= 5) scores.push({ h: i, a: j, label: i + "-" + j, p: p });
      }
    }
    scores.sort(function (a, b) { return b.p - a.p; });

    var htH = 0, htD = 0, htA = 0, htO05 = 0, htO15 = 0;
    var htScores = [];
    for (var hi = 0; hi <= 5; hi++) {
      for (var hj = 0; hj <= 5; hj++) {
        var hp = htMat[hi][hj];
        if (hi > hj) htH += hp; else if (hi === hj) htD += hp; else htA += hp;
        if (hi + hj >= 1) htO05 += hp;
        if (hi + hj >= 2) htO15 += hp;
        htScores.push({ h: hi, a: hj, label: hi + "-" + hj, p: hp });
      }
    }
    htScores.sort(function (a, b) { return b.p - a.p; });

    var goalDist = computeGoalDistribution(ftMat);
    var htFt = computeHtFtMatrix(htMat, lam.lambdaH, lam.lambdaA, lam.htLambdaH, lam.htLambdaA, lam.rho);

    var odds = params.hkjc;
    var bankroll = params.bankroll;
    var kFrac = params.kellyFrac;

    var ahHome = null, ahAway = null, ouOver = null, ouUnder = null;
    if (odds.ahLine !== null) {
      ahHome = evalMarketDistribution(ftMat, "ah", odds.ahLine, "home", odds.ahHome, bankroll, kFrac);
      ahAway = evalMarketDistribution(ftMat, "ah", odds.ahLine, "away", odds.ahAway, bankroll, kFrac);
    }
    if (odds.ouLine !== null && odds.ouLine > 0) {
      ouOver = evalMarketDistribution(ftMat, "ou", odds.ouLine, "over", odds.ouOver, bankroll, kFrac);
      ouUnder = evalMarketDistribution(ftMat, "ou", odds.ouLine, "under", odds.ouUnder, bankroll, kFrac);
    }

    var htCandidates = [];
    var htIsRefOnly = false;
    if (odds.htAhLine !== null) {
      htCandidates.push(
        evalMarketDistribution(htMat, "ah", odds.htAhLine, "home", odds.htAhHome, bankroll, kFrac),
        evalMarketDistribution(htMat, "ah", odds.htAhLine, "away", odds.htAhAway, bankroll, kFrac)
      );
    }
    if (odds.htOuLine !== null && odds.htOuLine > 0) {
      htCandidates.push(
        evalMarketDistribution(htMat, "ou", odds.htOuLine, "over", odds.htOuOver, bankroll, kFrac),
        evalMarketDistribution(htMat, "ou", odds.htOuLine, "under", odds.htOuUnder, bankroll, kFrac)
      );
    }
    if (!htCandidates.length) {
      htIsRefOnly = true;
      var refHtOu = (lam.htLambdaH + lam.htLambdaA) >= 1.35 ? 1.5 : 1.0;
      htCandidates.push(
        evalMarketDistribution(htMat, "ou", refHtOu, "over", null, bankroll, kFrac),
        evalMarketDistribution(htMat, "ou", refHtOu, "under", null, bankroll, kFrac)
      );
    }

    var oddsMech = analyzeOddsMechanics(m, odds.ahLine, params.oddsUI);
    var verdict = runDecisionEngine(
      m, ahHome, ahAway, ouOver, ouUnder, odds.ahLine, odds.ouLine,
      htCandidates, { isRefOnly: htIsRefOnly }, lam.npxgUsed, lam.peerConfig,
      lam.decayedH2H, oddsMech, params.contextFactors
    );
    if (lam.htAutoNormalized) {
      verdict.globalWarnings.push("🛡️ 上半場場均自動換算：偵測到 JSON 嘅 firstHalf.gf/ga 疑似填入全季總入失球，系統已自動換算為場均數以防上半場 λ 爆表。");
    }
    if (lam.injOverlapGuarded) {
      verdict.globalWarnings.push("🛡️ 防重複扣傷停修正：absentPlayers 已大幅扣除主力攻力，系統已自動削弱 homeAdvantageAnalysis 內嘅重疊負數修正以防 λ 與凱利注碼失真。");
    }
    var matchScript = generateMatchScript(m, pH, pD, pA, lam.lambdaH, lam.lambdaA, scores[0], pBtts, pO25, htFt, oddsMech);

    return {
      lam: lam,
      ftMat: ftMat,
      htMat: htMat,
      pH: pH, pD: pD, pA: pA,
      doubleChance: { p1X: pH + pD, pX2: pA + pD, p12: pH + pA },
      pBtts: pBtts, pCsH: pCsH, pCsA: pCsA, pO25: pO25,
      htH: htH, htD: htD, htA: htA, htO05: htO05, htO15: htO15,
      scores: scores,
      topScores: scores.slice(0, 9),
      predictedScore: scores[0],
      htScores: htScores.slice(0, 3),
      goalDist: goalDist,
      htFt: htFt,
      matchScript: matchScript,
      ahLine: odds.ahLine, ahHome: ahHome, ahAway: ahAway,
      ouLine: odds.ouLine, ouOver: ouOver, ouUnder: ouUnder,
      htAhLine: odds.htAhLine, htOuLine: odds.htOuLine,
      htCandidates: htCandidates,
      oddsMech: oddsMech,
      verdict: verdict
    };
  }

  global.MatchEngine = {
    esc: esc,
    safeNum: safeNum,
    fmtSign: fmtSign,
    getTeamInitials: getTeamInitials,
    parseLineInput: parseLineInput,
    formatAhLabel: formatAhLabel,
    parseScoreStr: parseScoreStr,
    normalizeFirstHalfPair: normalizeFirstHalfPair,
    getTeamNpxgMeta: getTeamNpxgMeta,
    detectPlayerRole: detectPlayerRole,
    detectReplacementGrade: detectReplacementGrade,
    getVorpMultiplier: getVorpMultiplier,
    normalizeGkValue: normalizeGkValue,
    normalizeWeather: normalizeWeather,
    normalizeEuroAsiaCompare: normalizeEuroAsiaCompare,
    normalizeLinePattern: normalizeLinePattern,
    normalizeHeatOutcome: normalizeHeatOutcome,
    classifyPeerTierLean: classifyPeerTierLean,
    normalizeLineMovement: normalizeLineMovement,
    autoDetectContext: autoDetectContext,
    inferPeerTacticalFromMatch: inferPeerTacticalFromMatch,
    calcDecayedH2H: calcDecayedH2H,
    calcDevig1x2: calcDevig1x2,
    detectDynamicLinePattern: detectDynamicLinePattern,
    computeEuroToAsianConversion: computeEuroToAsianConversion,
    inferOddsAnalysisFromMatch: inferOddsAnalysisFromMatch,
    analyzeOddsMechanics: analyzeOddsMechanics,
    evaluateScoreSettlement: evaluateScoreSettlement,
    runFullPrediction: runFullPrediction
  };
})(window);
