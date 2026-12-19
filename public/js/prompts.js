/* ==========================================================================
   MatchPulse AI v4.0 — Gemini Prompt Generators, Quick Match Builder & History
   ========================================================================== */
(function (global) {
  "use strict";

  var HISTORY_KEYS = [
    "ai_football_dashboard_v40_history",
    "ai_football_dashboard_v38_history",
    "ai_football_dashboard_v37_history",
    "ai_football_dashboard_v36_history",
    "ai_football_dashboard_v35_history",
    "ai_football_dashboard_v34_history"
  ];
  var PRIMARY_HISTORY_KEY = HISTORY_KEYS[0];

  function build16RuleGeminiPrompt(home, away, dateStr, prefilled) {
    var h = (home || "").trim() || "【主隊】";
    var a = (away || "").trim() || "【客隊】";
    var d = dateStr || new Date().toISOString().slice(0, 10);
    var p = prefilled || {};

    var hkjcLines = [];
    if (p.hasFtAh) {
      hkjcLines.push("- 全場讓球（主隊視角）：盤口 " + (p.ahLineRaw || "未填") + " ｜ 主隊 " + (p.ahHome != null ? p.ahHome.toFixed(2) : "未填") + " / 客隊 " + (p.ahAway != null ? p.ahAway.toFixed(2) : "未填"));
    } else {
      hkjcLines.push("- 全場讓球（主隊視角）：未填");
    }
    if (p.hasFtOu) {
      hkjcLines.push("- 全場入球大細：球線 " + (p.ouLineRaw || "未填") + " ｜ 大球 " + (p.ouOver != null ? p.ouOver.toFixed(2) : "未填") + " / 細球 " + (p.ouUnder != null ? p.ouUnder.toFixed(2) : "未填"));
    } else {
      hkjcLines.push("- 全場入球大細：未填");
    }
    if (p.has1x2) {
      hkjcLines.push("- 主客和 (1X2)：主勝 " + (p.homeWin != null ? p.homeWin.toFixed(2) : "未填") + " / 和波 " + (p.draw != null ? p.draw.toFixed(2) : "未填") + " / 客勝 " + (p.awayWin != null ? p.awayWin.toFixed(2) : "未填"));
    }
    if (p.hasHtAh) {
      hkjcLines.push("- 半場讓球（主隊視角）：盤口 " + (p.htAhLineRaw || "未填") + " ｜ 半主 " + (p.htAhHome != null ? p.htAhHome.toFixed(2) : "未填") + " / 半客 " + (p.htAhAway != null ? p.htAhAway.toFixed(2) : "未填"));
    }
    if (p.hasHtOu) {
      hkjcLines.push("- 半場入球大細：球線 " + (p.htOuLineRaw || "未填") + " ｜ 半大 " + (p.htOuOver != null ? p.htOuOver.toFixed(2) : "未填") + " / 半細 " + (p.htOuUnder != null ? p.htOuUnder.toFixed(2) : "未填"));
    }

    return "請幫我用即時搜尋嚴格 Fact-Check 以下足球賽事，配合我已經先填入嘅香港馬會 (HKJC) 即時實盤賠率，直接預測最終賽果並話我知「今場應該點樣買」，再輸出一段可以直接貼入「MatchPulse AI 賽果預測與實戰評估系統 (兼容 v3.8 結構)」嘅完整純 JSON（所有文字請用繁體中文／香港足球術語）：\n\n" +
      "主隊：" + h + "\n客隊：" + a + "\n比賽日期：" + d + "\n\n" +
      "【我已先填入嘅香港馬會 (HKJC) 即時實盤賠率】\n" +
      hkjcLines.join("\n") + "\n\n" +
      "【核心賽果預測與實戰買法要求（請先於回覆頂部直接列出結論）】\n" +
      "請結合「五大原則（信賠不信變、信小不信大、信深不信淺、信冷不信熱、信升不信降）」、歐亞折算縱橫比較、近 10 場非十二碼 npxG、高權重同級正選對手取態、由近到遠遞減往績及避坑閘門做交叉比對，清晰列出：\n" +
      "① 預測最終比數（Top 2 波膽）與勝負方向（主勝 / 和局 / 客勝）\n" +
      "② 首選買法（全場讓球 vs 全場大小球 vs 上半場賽道 vs 建議唔買 NO BET）\n" +
      "③ ⭐ 信心指數（0–100 分 ＋ 1–5 粒星級 ＋ A+/A/B/C/D 等級 ＋ 評分依據）\n" +
      "④ 同級排名對手（雙方正常正選前提）作戰取態拆解：弱隊係死守定有反抗能力？強隊有無能力破類似排陣穿盤？\n" +
      "⑤ 歐亞折算與造熱解盤（四大要素：實力隊 vs 熱點隊、初→終縱向造熱成敗、終盤 vs 終賠橫向降賠付／大熱必死、換位思考反駁、建議注碼）。\n\n" +
      "嚴格 Fact-Check 要求（v3.8 16 大鐵律）：\n" +
      "1. 必須核實當季最新聯賽積分榜排名與積分，寫入 home.rank 與 away.rank 字串（嚴禁挪用上季排名，查唔到請填「未能核實」）。\n" +
      "2. 近況分開原本聯賽近 5 場 (home/away.leagueRecent5) 及盃賽／洲際賽近 5 場 (otherRecent5)，每項格式 {date, comp, opponent, score, result}。\n" +
      "3. 核實真實 H2H、兩隊最新傷停／停賽球員（頂層陣列 absentPlayers，每項必有 side: \"home\"|\"away\", active: true/false，長期傷兵預設 false）及賽程體能風險。\n" +
      "4. 搵出當刻真實外圍莊家（優先查 Pinnacle / Bet365 / 皇冠／澳彩／球探真實亞洲讓球與大小球主線，嚴禁盲目預設 2.75，須核實當刻開緊 2.0 / 2.25 / 2.5 / 2.75 / 3.0 定 3.25 並於 source 註明「實盤核實」或「由2.5歐盤折算」）寫入頂層 externalOdds {source, homeWin, draw, awayWin, ahLine, ahHome, ahAway, ouLine, ouOver, ouUnder, htAhLine, htOuLine}，並將我提供嘅馬會賠率平鋪寫入頂層 hkjcOdds {ahLine, ahHome, ahAway, ouLine, ouOver, ouUnder}。\n" +
      "5. 拆解純主場 (home.venueSplit) 及純作客 (away.venueSplit)：包含 matches, record, goals, npxgFor, npxgAgainst, over25Pct, bttsPct, cleanSheetPct, venueRating，以及頂層 homeAdvantageAnalysis {summary, homeAtkAdj, awayAtkAdj}。防重複扣傷兵鐵律：homeAtkAdj／awayAtkAdj 只反映純主客場氣氛與場地適應增減（一般約 -0.08 至 +0.12），若 absentPlayers 已大幅扣除主力 atkDelta，切勿喺 homeAtkAdj／awayAtkAdj 重複再扣傷兵因素！\n" +
      "6. 【近10場 npxG ＋ 十二碼 0.50 折算鐵律】home/away.npxgLast10 {matches, npxgFor, npxgAgainst, npGoalsFor, npGoalsAgainst, penaltiesFor, penaltiesAgainst, excludePenalties: true, source}：npxgFor／npxgAgainst 仍必須填純非十二碼運動戰 npxG（並同步填入 home/away.xgFor 及 xgAgainst），同時**必須準確核實近 10 場獲得／被判十二碼次數**填入 penaltiesFor 與 penaltiesAgainst，系統會自動按「每球十二碼 = 0.50 xG」折算加回（避免重複計算，亦如實反映造點能力）。\n" +
      "7. 【上半場拆解】核實 home/away.firstHalf {matches, record, goals, gf, ga, over05Pct, over15Pct, cleanSheetPct, styleTag} 及頂層 firstHalfAnalysis {tempoAdj, summary}。鐵律：gf 與 ga 必須填「場均」上半場入球／失球（例如 0.72、0.45），嚴禁填全季總數（如 12、8）以免上半場 λ 爆表！\n" +
      "8. 【高權重：同級排名對手實績與作戰取態 (handicapTierAnalysis · 雙方正常正選前提)】填寫 favoriteSide, underdogSide, normalLineupFilterVerified: true、favoriteVsUnderdogTier {tierLabel, record, coverPct, busBreakingAbility(\"strong\"/\"medium\"/\"weak\"), tacticalApproach, rating, samples(必為字串陣列 string[]), note}、underdogVsFavoriteTier {tierLabel, record, holdPct, tacticalStance(\"park_bus\"/\"counter_threat\"/\"open_fight\"), resistanceLevel, rating, samples(必為字串陣列 string[]), note}、tacticalClashSummary、lean（明確標明「讓球方」／「受讓方」／「均勢」）、summary。\n" +
      "9. 【近10場非十二碼終結診斷】填寫 home/away.finishing {matches, goalsFor, goalsAgainst, totalXgFor, totalXgAgainst, finishingTag, note} 及頂層 finishingAnalysis {summary}，指出有否十二碼灌水。\n" +
      "10. 【v3.8 歐亞折算與造熱解盤鐵律 (lineMovement)】嚴格跟足五大原則與四大要素，結構必含巢狀 opening {homeWin,draw,awayWin,ahLine,ahHome,ahAway,ouLine}、closing {homeWin,draw,awayWin,ahLine,ahHome,ahAway,ouLine}、bookmakers [{name, bookType:\"big\"|\"small\", returnRate, open1x2, close1x2, openAh, closeAh, openOu, closeOu, lean}]（歐平折算剔除返還率 <86% 小莊）；同步填入 oddsAnalysis，**以下五欄必用精確英文枚舉碼（嚴禁填中文句子）**：strengthTeam (\"home\"|\"away\"|\"even\")、hotTeam (\"home\"|\"away\"|\"none\")、linePattern (\"static\"|\"similar_dog\"|\"similar_fav\"|\"jump_both_up\"|\"jump_both_down\")、heatOutcome (\"auto\"|\"heat_success\"|\"heat_fail\"|\"mid_water_danger\"|\"neutral\")、euroAsiaCompare (\"auto\"|\"lower_payout_home\"|\"lower_payout_away\"|\"overheat_home\"|\"overheat_away\"|\"aligned\")，文字解讀寫入 devilsAdvocate、counterRefuted (true/false)、counterConclusion、stance、trapAlert、summary。注意方向：hotTeam＝市場受熱方；heat_success＝受熱方升盤／降水造熱成功（易出非受熱方）；heat_fail＝受熱方降盤／升水阻盤（反撐受熱方本人），切忌填反。\n" +
      "11. 【缺陣 vs 後備嚴格區分】頂層 absentPlayers 每項加上 roleType (\"out\" / \"bench\" / \"gk\")，注意防守削弱 defDelta 填正數。\n" +
      "12. 【臨場環境與微結構掃描】頂層 contextFactors {homeGk:\"normal\"|\"backup_proven\"|\"backup_weak\"|\"super\", awayGk, homeLookahead, awayLookahead, homeHeavyLegs, awayHeavyLegs, weather:\"normal\"|\"cold_snow\"|\"heavy_rain\", relocatedHome, homeZeroDm, awayZeroDm, highCardRisk}。防重複扣分鐵律：若已將 homeHeavyLegs 或 awayHeavyLegs 設為 true，對應球隊嘅 schedule.fatigueAdj 請填 0（勿重複扣兩次體能分）。另實戰計法：遇讓半一 (-0.75) 贏一球贏半亦當贏（毋須輸錢），遇受讓半一 (+0.75) 輸一球輸半亦當輸計風險。\n" +
      "13. 【替補實力落差核實 (Replacement VORP)】absentPlayers 每項加上 replacementName、replacementStats、replacementGrade (\"equal\" / \"moderate\" / \"cliff\")。\n" +
      "14. 【往績 (H2H) 由近到遠遞減加權】頂層 h2h {summary, matches: [{date, comp, home, away, score}]}。\n" +
      "15. 【最終總結推薦必附信心指數】明確給出信心指數（0–100分 ＋ 1–5粒星級 ＋ A+/A/B/C/D 等級 ＋ 對應注碼建議）。\n" +
      "16. 【落注前強制換位思考】必須設想對立面最有力反駁（devilsAdvocate）並正面檢驗能否徹底駁倒（counterRefuted: true/false）。\n\n" +
      "請先俾我「預測賽果＋今場點樣買（含信心指數與換位反駁）」嘅實戰結論，再輸出 100% 對齊 v3.8 結構（頂層必含 homeTeam, awayTeam, league, matchDate, hkjcOdds, externalOdds, absentPlayers, contextFactors, lineMovement）嘅完整純 JSON。";
  }

  function buildGeminiReviewPrompt(m, calc, ctx) {
    var E = global.MatchEngine;
    var np = calc.lam.npxgUsed;
    var pt = calc.lam.peerConfig;
    var h2h = calc.lam.decayedH2H;
    var conf = calc.verdict.confidence;
    var mech = calc.oddsMech;

    function fmtOpt(label, obj) {
      if (!obj) return null;
      var evTxt = obj.ev !== null ? ("EV " + (obj.ev >= 0 ? "+" : "") + (obj.ev * 100).toFixed(1) + "%") : "未填馬會賠率";
      var oddsTxt = obj.odds ? ("馬會 " + obj.odds.toFixed(2)) : "馬會未填";
      var stakeTxt = obj.kellyStake > 0 ? (" · 凱利建議 HK$" + Math.round(obj.kellyStake)) : "";
      return "- " + label + "：有效勝率 " + (obj.effWinRate * 100).toFixed(1) + "% ｜ 公平賠 " + obj.fairOdds.toFixed(2) + " ｜ " + oddsTxt + " ｜ " + evTxt + stakeTxt;
    }

    var marketLines = [
      calc.ahHome ? fmtOpt("全場讓球主 " + m.homeTeam + " (" + (calc.ahLine > 0 ? "+" + calc.ahLine : calc.ahLine) + ")", calc.ahHome) : null,
      calc.ahAway ? fmtOpt("全場讓球客 " + m.awayTeam + " (" + (-calc.ahLine > 0 ? "+" + (-calc.ahLine) : -calc.ahLine) + ")", calc.ahAway) : null,
      calc.ouOver ? fmtOpt("全場大 " + calc.ouLine + " 球", calc.ouOver) : null,
      calc.ouUnder ? fmtOpt("全場細 " + calc.ouLine + " 球", calc.ouUnder) : null
    ].filter(Boolean);

    var htLines = (calc.htCandidates || []).map(function (ht) {
      var lbl = ht.type === "ah"
        ? ("半場讓球 " + (ht.side === "home" ? m.homeTeam : m.awayTeam) + " (" + (ht.side === "home" ? (ht.line > 0 ? "+" + ht.line : ht.line) : (-ht.line > 0 ? "+" + (-ht.line) : -ht.line)) + ")")
        : ("半場" + (ht.side === "over" ? "大 " : "細 ") + ht.line + " 球");
      return fmtOpt(lbl, ht);
    }).filter(Boolean);

    var activeAbsTxt = (m.absentPlayers || []).filter(function (p) { return p && p.active; }).map(function (p) {
      return "- [" + (p.side === "home" ? m.homeTeam : m.awayTeam) + "] " + p.name + "（" + E.detectPlayerRole(p) + " / 替補：" + (p.replacementName || "--") + " [" + E.detectReplacementGrade(p) + "]）";
    });

    return "以下係我用「MatchPulse AI 賽果預測與實戰評估系統 (v3.8 歐亞折算核心)」跑出嚟嘅完整預測數據與最新香港馬會實盤賠率，請你以資深實戰分析師角度幫我覆核最終賽果並直接話我知「今場應該點樣買」：\n\n" +
      "⚽ 賽事：" + m.homeTeam + " vs " + m.awayTeam + "（" + (m.league || "") + "｜" + (m.matchDate || "") + "）\n" +
      "🏆 模型最熱預測波膽：" + calc.predictedScore.label + " (" + (calc.predictedScore.p * 100).toFixed(1) + "%) ｜ Top 3：" + calc.topScores.slice(0, 3).map(function (s) { return s.label + "(" + (s.p * 100).toFixed(1) + "%)"; }).join("、") + "\n" +
      "📈 1X2 勝率：" + (calc.pH * 100).toFixed(1) + "% / " + (calc.pD * 100).toFixed(1) + "% / " + (calc.pA * 100).toFixed(1) + "% ｜ 半全場首選：" + (calc.htFt.sorted[0] ? (calc.htFt.sorted[0].label + " " + (calc.htFt.sorted[0].p * 100).toFixed(1) + "%") : "--") + "\n" +
      "🎯 近10場 npxG（十二碼折算 " + (np.penXgWeight ?? 0.5).toFixed(2) + "/球）：主 " + np.homeF.toFixed(2) + "/" + np.homeA.toFixed(2) + " → 有效 " + (np.effHomeF ?? np.homeF).toFixed(2) + "/" + (np.effHomeA ?? np.homeA).toFixed(2) + " ｜ 客 " + np.awayF.toFixed(2) + "/" + np.awayA.toFixed(2) + " → 有效 " + (np.effAwayF ?? np.awayF).toFixed(2) + "/" + (np.effAwayA ?? np.awayA).toFixed(2) + "\n" +
      "⚔️ 同級正選對手參數（高權重 " + pt.peerWeightPct + "% · 正選核實=" + pt.normalLineupOnly + "）：強隊破陣=" + pt.favBusBreak + " ｜ 弱隊取態=" + pt.dogStance + "\n" +
      "⏳ 往績由近到遠遞減（上限 " + pt.h2hMaxWeightPct + "%）：" + h2h.summaryText + "\n" +
      "🧭 歐亞折算與造熱解盤：實力=" + mech.ui.strengthTeam + " / 熱點=" + mech.ui.hotTeam + " ｜ 縱向=" + mech.effectiveHeat + " ｜ 橫向(優先)=" + mech.latLabel + "\n" +
      "🔄 換位思考壓力測試：" + mech.devilsAdvocate + "（" + mech.counterConclusion + "）\n" +
      "📊 泊松預期入球 λ：全場 " + calc.lam.lambdaH.toFixed(2) + " vs " + calc.lam.lambdaA.toFixed(2) + "（總 " + (calc.lam.lambdaH + calc.lam.lambdaA).toFixed(2) + "）｜ 上半場 " + calc.lam.htLambdaH.toFixed(2) + " vs " + calc.lam.htLambdaA.toFixed(2) + "\n" +
      "🛡️ 臨場微結構：主龍門=" + ctx.homeGk + "、客龍門=" + ctx.awayGk + "、留力=" + ctx.homeLookahead + "/" + ctx.awayLookahead + "、體能債=" + ctx.homeHeavyLegs + "/" + ctx.awayHeavyLegs + "、天氣=" + ctx.weather + "、異地=" + ctx.relocatedHome + "、紅牌風險=" + ctx.highCardRisk + "\n\n" +
      "【馬會實盤精算表（全場）】\n" + (marketLines.length ? marketLines.join("\n") : "- 尚未填入全場盤口") + "\n\n" +
      "【上半場賽道精算】\n" + (htLines.length ? htLines.join("\n") : "- 暫無半場盤口") + "\n\n" +
      (activeAbsTxt.length ? ("【已啟用傷停與替補 VORP】\n" + activeAbsTxt.join("\n") + "\n\n") : "") +
      "【系統初步結論與信心指數】\n" +
      "- " + calc.verdict.headline + "\n" +
      "- ⭐ 信心指數：" + conf.score + "/100 (" + conf.stars + " · " + conf.grade + "級 · " + conf.tierLabel + ")\n" +
      "- " + calc.verdict.reasoning + "\n\n" +
      "請幫我總結：① 你最看好嘅最終賽果／波膽範圍；② 最值得落注嘅 1 個核心買法（或明確叫我 NO BET 避坑）；③ 最終信心指數覆核與臨場關鍵留意位。";
  }

  function buildTextBriefReport(m, calc) {
    var np = calc.lam.npxgUsed;
    var pt = calc.lam.peerConfig;
    var conf = calc.verdict.confidence;
    var topHtFt = calc.htFt.sorted[0];
    return [
      "⚽ " + m.homeTeam + " vs " + m.awayTeam + " (" + (m.league || "") + " | " + (m.matchDate || "") + ")",
      "🎯 預測最熱比數：" + calc.predictedScore.label + " (" + (calc.predictedScore.p * 100).toFixed(1) + "%) ｜ Top 3：" + calc.topScores.slice(0, 3).map(function (s) { return s.label + "(" + (s.p * 100).toFixed(1) + "%)"; }).join("、"),
      "📈 1X2 勝率：" + (calc.pH * 100).toFixed(1) + "% / " + (calc.pD * 100).toFixed(1) + "% / " + (calc.pA * 100).toFixed(1) + "% ｜ 最熱半全場：" + (topHtFt ? (topHtFt.label + " " + (topHtFt.p * 100).toFixed(1) + "%") : "--"),
      "📊 全場預期入球 λ：" + calc.lam.lambdaH.toFixed(2) + " vs " + calc.lam.lambdaA.toFixed(2) + " (總 " + (calc.lam.lambdaH + calc.lam.lambdaA).toFixed(2) + ") ｜ 上半場：" + calc.lam.htLambdaH.toFixed(2) + " vs " + calc.lam.htLambdaA.toFixed(2),
      "🧪 近10場 xG (含十二碼 " + (np.penXgWeight ?? 0.5).toFixed(2) + "/球折算)：主 " + (np.effHomeF ?? np.homeF).toFixed(2) + "/" + (np.effHomeA ?? np.homeA).toFixed(2) + " ｜ 客 " + (np.effAwayF ?? np.awayF).toFixed(2) + "/" + (np.effAwayA ?? np.awayA).toFixed(2),
      "⚔️ 同級正選取態 (" + pt.peerWeightPct + "%)：強隊破陣=" + pt.favBusBreak + " ｜ 弱隊取態=" + pt.dogStance,
      "🧭 歐亞橫向解盤：" + (calc.oddsMech ? calc.oddsMech.latLabel : "--"),
      "🏆 實戰決策：" + calc.verdict.headline,
      "⭐ 信心指數：" + conf.score + "/100 (" + conf.stars + " · " + conf.grade + "級 · " + conf.stakeGuide + ")",
      "📖 賽況劇本：" + calc.matchScript
    ].join("\n");
  }

  function buildQuickMatchObject(form) {
    var E = global.MatchEngine;
    var hName = (form.homeTeam || "").trim() || "主隊";
    var aName = (form.awayTeam || "").trim() || "客隊";
    var league = (form.league || "").trim() || "自訂賽事預測";
    var matchDate = form.matchDate || new Date().toISOString().slice(0, 10);

    var hF = Math.max(0.2, E.safeNum(form.homeNpxgF, 1.50));
    var hA = Math.max(0.2, E.safeNum(form.homeNpxgA, 1.20));
    var aF = Math.max(0.2, E.safeNum(form.awayNpxgF, 1.30));
    var aA = Math.max(0.2, E.safeNum(form.awayNpxgA, 1.35));

    var ahLine = E.parseLineInput(form.ahLine);
    var ouLine = E.parseLineInput(form.ouLine);
    var ahHome = E.safeNum(form.ahHome, null);
    var ahAway = E.safeNum(form.ahAway, null);
    var ouOver = E.safeNum(form.ouOver, null);
    var ouUnder = E.safeNum(form.ouUnder, null);
    var o1 = E.safeNum(form.homeWin, null);
    var oD = E.safeNum(form.draw, null);
    var o2 = E.safeNum(form.awayWin, null);

    var favSide = (ahLine != null && ahLine > 0) ? "away" : "home";

    return {
      league: league,
      homeTeam: hName,
      awayTeam: aName,
      matchDate: matchDate,
      leagueProfile: {
        tags: ["⚡ 快速手動建立賽事", "近10場非十二碼 npxG 模型", "可即時微調戰術與傷停"],
        description: "由快速新建預測精靈建立，已即時套用 Dixon-Coles 泊松賽果預測、半全場卷積、同級取態與歐亞折算引擎。",
        avgHomeXg: 1.48,
        avgAwayXg: 1.25,
        rho: -0.05
      },
      home: {
        rank: form.homeRank || "手動建立（可再補充排名）",
        xgFor: hF,
        xgAgainst: hA,
        npxgLast10: {
          matches: 10, npxgFor: hF, npxgAgainst: hA,
          npGoalsFor: null, npGoalsAgainst: null, penaltiesFor: 0, penaltiesAgainst: 0,
          excludePenalties: true, source: "用戶手動輸入近10場 npxG"
        },
        formSummary: "手動快速建模，可於「模型調校與馬會盤口」加入傷停或微調環境開關。",
        venueSplit: { matches: 0, record: "--", goals: "--", npxgFor: hF, npxgAgainst: hA, xgFor: hF, xgAgainst: hA, over25Pct: null, bttsPct: null, cleanSheetPct: null, venueRating: "標準主場" },
        firstHalf: { matches: 0, record: "--", goals: "--", gf: null, ga: null, over05Pct: null, over15Pct: null, cleanSheetPct: null, styleTag: "標準節奏" },
        finishing: { matches: 10, goalsFor: null, goalsAgainst: null, totalXgFor: null, totalXgAgainst: null, finishingTag: "手動輸入基準", note: "尚未補充全季終結差，模型以近 10 場 npxG 計算。" },
        leagueRecent5: [],
        otherRecent5: [],
        schedule: { lastMatchDate: "--", restDays: 5, matchesLast14d: 2, nextFixture: "--", rotationRisk: "低", fatigueAdj: 0 },
        motivation: "正常作戰"
      },
      away: {
        rank: form.awayRank || "手動建立（可再補充排名）",
        xgFor: aF,
        xgAgainst: aA,
        npxgLast10: {
          matches: 10, npxgFor: aF, npxgAgainst: aA,
          npGoalsFor: null, npGoalsAgainst: null, penaltiesFor: 0, penaltiesAgainst: 0,
          excludePenalties: true, source: "用戶手動輸入近10場 npxG"
        },
        formSummary: "手動快速建模，可於「模型調校與馬會盤口」加入傷停或微調環境開關。",
        venueSplit: { matches: 0, record: "--", goals: "--", npxgFor: aF, npxgAgainst: aA, xgFor: aF, xgAgainst: aA, over25Pct: null, bttsPct: null, cleanSheetPct: null, venueRating: "標準作客" },
        firstHalf: { matches: 0, record: "--", goals: "--", gf: null, ga: null, over05Pct: null, over15Pct: null, cleanSheetPct: null, styleTag: "標準節奏" },
        finishing: { matches: 10, goalsFor: null, goalsAgainst: null, totalXgFor: null, totalXgAgainst: null, finishingTag: "手動輸入基準", note: "尚未補充全季終結差，模型以近 10 場 npxG 計算。" },
        leagueRecent5: [],
        otherRecent5: [],
        schedule: { lastMatchDate: "--", restDays: 5, matchesLast14d: 2, nextFixture: "--", rotationRisk: "低", fatigueAdj: 0 },
        motivation: "正常作戰"
      },
      homeAdvantageAnalysis: { homeAdvStrength: "標準", awayDropoffLevel: "中", awayOvercomeChance: "中", homeAtkAdj: 0.02, awayAtkAdj: -0.02, summary: "快速手動建模採用標準主客場平衡係數。" },
      firstHalfAnalysis: { tempoAdj: 0, summary: "未指定特殊開局節奏，預設以全場 λ × 44% 推算半場。" },
      handicapTierAnalysis: {
        favoriteSide: favSide, underdogSide: favSide === "home" ? "away" : "home",
        normalLineupFilterVerified: true,
        favoriteVsUnderdogTier: { tierLabel: "待補充", record: "--", coverPct: 50, busBreakingAbility: "medium", tacticalApproach: "待補充", rating: "中性基準 (50%)", samples: [], note: "可於模型調校頁自訂強隊破密集能力。" },
        underdogVsFavoriteTier: { tierLabel: "待補充", record: "--", holdPct: 50, tacticalStance: "counter_threat", resistanceLevel: "medium", rating: "中性基準 (50%)", samples: [], note: "可於模型調校頁自訂弱隊作戰取態。" },
        tacticalClashSummary: "快速建模預設中性對位，可於「模型調校與馬會盤口」按實戰判斷微調。",
        lean: "", summary: ""
      },
      finishingAnalysis: { summary: "模型直接以你輸入嘅近 10 場非十二碼 npxG 作為核心攻防參數。" },
      lineMovement: {
        opening: { homeWin: o1, draw: oD, awayWin: o2, ahLine: ahLine, ahHome: ahHome, ahAway: ahAway, ouLine: ouLine != null ? ouLine : 2.5 },
        closing: { homeWin: o1, draw: oD, awayWin: o2, ahLine: ahLine, ahHome: ahHome, ahAway: ahAway, ouLine: ouLine != null ? ouLine : 2.5 },
        bookmakers: [],
        oddsAnalysis: {
          strengthTeam: favSide === "home" && ahLine != null && ahLine <= -0.25 ? "home" : (ahLine != null && ahLine >= 0.25 ? "away" : "even"),
          hotTeam: "none",
          linePattern: "static",
          heatOutcome: "auto",
          euroAsiaCompare: "auto",
          devilsAdvocate: "快速建模提示：落注前請檢視雙方正選名單、歐亞折算水位及臨場走盤。",
          counterRefuted: false,
          counterConclusion: "建議搭配「產生 Gemini 16 大鐵律指令」自動搜集完整情報與多莊初尾盤。"
        },
        stance: "手動輸入盤口基準", confidence: "中", trapAlert: "未匯入多莊初尾盤變化，請留意臨場水位異動。", summary: "手動輸入盤口已同步至儀表板。"
      },
      tacticalOpennessAdj: 0,
      h2h: { summary: "快速建模未匯入對賽往績（影響 0%）。", matches: [] },
      news: ["此賽事透過「快速手動建立」產生，隨時可於上方微調 npxG、新增傷停球員，或使用 Gemini 指令補全深度情報。"],
      absentPlayers: [],
      contextFactors: {
        homeGk: "normal", awayGk: "normal",
        homeLookahead: false, awayLookahead: false,
        homeHeavyLegs: false, awayHeavyLegs: false,
        weather: "normal", relocatedHome: false,
        homeZeroDm: false, awayZeroDm: false, highCardRisk: false
      },
      hkjcOdds: (ahLine != null || ahHome != null || ouLine != null || ouOver != null)
        ? { ahLine: ahLine, ahHome: ahHome, ahAway: ahAway, ouLine: ouLine != null ? ouLine : 2.5, ouOver: ouOver, ouUnder: ouUnder }
        : undefined,
      externalOdds: {
        source: "手動輸入賠率",
        homeWin: o1, draw: oD, awayWin: o2,
        ahLine: ahLine != null ? ahLine : 0, ahHome: ahHome, ahAway: ahAway,
        ouLine: ouLine != null ? ouLine : 2.5, ouOver: ouOver, ouUnder: ouUnder,
        htAhLine: null, htAhHome: null, htAhAway: null,
        htOuLine: null, htOuOver: null, htOuUnder: null
      },
      factCheckNotes: [
        { item: "快速手動建模", status: "manual", detail: "由用戶快速輸入兩隊名稱、npxG 及賠率建立；建議配合 Gemini Fact-Check 補齊傷停與多莊數據。" }
      ]
    };
  }

  // -------------------------------------------------------------------------
  // LocalStorage Match History (Migrates v3.4 – v3.8 transparently)
  // -------------------------------------------------------------------------
  function getHistory() {
    try {
      var merged = [];
      HISTORY_KEYS.forEach(function (k) {
        var raw = localStorage.getItem(k);
        if (!raw) return;
        var arr = JSON.parse(raw);
        if (!Array.isArray(arr)) return;
        arr.forEach(function (item) {
          if (!item || !item.homeTeam || !item.awayTeam) return;
          var exists = merged.some(function (x) {
            return x.homeTeam === item.homeTeam && x.awayTeam === item.awayTeam && x.matchDate === item.matchDate;
          });
          if (!exists) merged.push(item);
        });
      });
      return merged.slice(0, 25);
    } catch (e) {
      return [];
    }
  }

  function saveMatchHistory(m) {
    try {
      var list = getHistory().filter(function (item) {
        return !(item.homeTeam === m.homeTeam && item.awayTeam === m.awayTeam && item.matchDate === m.matchDate);
      });
      list.unshift({
        savedAt: new Date().toLocaleString("zh-HK"),
        homeTeam: m.homeTeam,
        awayTeam: m.awayTeam,
        matchDate: m.matchDate || "",
        league: m.league || "",
        data: m
      });
      localStorage.setItem(PRIMARY_HISTORY_KEY, JSON.stringify(list.slice(0, 25)));
      return list.slice(0, 25);
    } catch (e) {
      return [];
    }
  }

  function deleteMatchHistory(idx) {
    try {
      var list = getHistory();
      list.splice(idx, 1);
      localStorage.setItem(PRIMARY_HISTORY_KEY, JSON.stringify(list));
      for (var i = 1; i < HISTORY_KEYS.length; i++) {
        localStorage.removeItem(HISTORY_KEYS[i]);
      }
      return list;
    } catch (e) {
      return [];
    }
  }

  function buildOffFieldScreenerPrompt(fixtures, scopeLabel) {
    var list = (fixtures || []).map(function (f, idx) {
      var kStr = "";
      if (f.kickoff_utc) {
        var d = new Date(f.kickoff_utc);
        if (Number.isFinite(d.getTime())) {
          var hkt = new Date(d.getTime() + 8 * 3600 * 1000);
          kStr = hkt.toISOString().slice(5, 16).replace("T", " ") + " HKT";
        }
      }
      return (idx + 1) + ". " + (f.league_name || f.league_code || "") + " ｜ " + f.home_team + " (" + (f.home_en || "") + ") vs " + f.away_team + " (" + (f.away_en || "") + ")" + (kStr ? (" ｜ 開波 " + kStr) : "");
    });

    return "你係專攻「場外因素錯價」嘅頂級足球實戰狙擊分析師。請用 Google 即時搜尋嚴格 Fact-Check 以下「未開波」足球賽事（範圍：" + (scopeLabel || "今日未開波") + "），專門幫我篩選出【擁有最多重大場外因素、已經令場波形成單邊明確投注方向】嘅 Top 3 重心場次（全部 文字用繁體中文／香港足球術語，寧缺毋濫，無明顯場外因素就唔好夾硬推）：\n\n" +
      "【候選未開波賽事名單（共 " + list.length + " 場）】\n" +
      (list.length ? list.join("\n") : "（暫無名單，請自動搜尋今日及明日未開波嘅歐洲五大聯賽＋歐聯／歐霸賽事）") + "\n\n" +
      "【重點核查 6 大場外因素（必須即時搜尋核實）】\n" +
      "1. 🚑 突發關鍵傷停／防線門將斷崖（正選龍門受傷派弱副選、雙中堅齊停、唯一純防中停賽、核心大腦缺陣）\n" +
      "2. ⚡ 極端體能債／賽程不對稱／留力陷阱（剛踢完歐戰客場／120分鐘／10人應戰 vs 單線休足7日；或3日後有歐戰生死戰被迫輪換）\n" +
      "3. 🔥 戰意極度不對稱（護級6分必死戰／爭冠搶分 vs 已提早出線或無欲無求）\n" +
      "4. 🌪️ 更衣室動盪／換帥／異地主場（剛炒領隊看守教頭帶隊、將帥不和罷訓、移師中立場或閉門）\n" +
      "5. 🌧️ 極端天氣／嚴哨微結構（嚴寒落雪 ≤2°C、暴雨爛地、特定嚴哨球證執法火爆打吡）\n" +
      "6. 💰 聰明錢盤口異常背書（外圍尖莊／歐莊已搶先升盤或急降水確認單邊方向）\n\n" +
      "【直接跳過（放落避坑名單）】：中游五五波、高紅牌混戰打吡、強隊讓超過 -1.75 深盤兼下週中踢歐戰。\n\n" +
      "請清晰輸出：\n" +
      "🏆 Top 3 最值得深入分析場次（每場列明：① 場外因素評分 0–100 ＋ S/A/B 級；② 核實咗邊幾項具體場外因素；③ 明確投注方向〔全場讓球／大小球／上半場〕；④ 開波前最後要核對嘅臨場風險）\n" +
      "🚫 建議直接跳過嘅 3–5 場五五波／陷阱波及原因。";
  }

  function parseFlexibleJson(rawText) {
    var raw = String(rawText || "").trim();
    if (!raw) throw new Error("輸入框內容為空");

    // 1. If fenced ```json ... ``` blocks exist (even multiple pasted), prefer the LAST valid match JSON
    var fenceMatches = raw.match(/```(?:json)?\s*([\s\S]*?)```/gi);
    if (fenceMatches && fenceMatches.length > 0) {
      for (var fi = fenceMatches.length - 1; fi >= 0; fi--) {
        var inner = fenceMatches[fi].replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
        try {
          var parsedFence = JSON.parse(inner);
          if (parsedFence && parsedFence.homeTeam && parsedFence.awayTeam) return parsedFence;
        } catch (eFence) { /* keep scanning */ }
      }
    }

    var cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
    var firstBrace = cleaned.indexOf("{");
    var lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.slice(firstBrace, lastBrace + 1);
    }

    var obj;
    try {
      obj = JSON.parse(cleaned);
    } catch (parseErr) {
      // 2. Fallback: if user pasted a new JSON right after an old one without clearing,
      //    scan balanced top-level {...} blocks and pick the LAST valid match JSON!
      var depth = 0, inStr = false, esc = false, start = -1, lastValid = null;
      for (var i = 0; i < raw.length; i++) {
        var ch = raw[i];
        if (inStr) {
          if (esc) { esc = false; }
          else if (ch === "\\") { esc = true; }
          else if (ch === "\"") { inStr = false; }
          continue;
        }
        if (ch === "\"") { inStr = true; continue; }
        if (ch === "{") {
          if (depth === 0) start = i;
          depth++;
        } else if (ch === "}") {
          depth--;
          if (depth === 0 && start !== -1) {
            try {
              var cand = JSON.parse(raw.slice(start, i + 1));
              if (cand && cand.homeTeam && cand.awayTeam) lastValid = cand;
            } catch (eCand) { /* ignore malformed block */ }
            start = -1;
          }
        }
      }
      if (lastValid) return lastValid;
      throw parseErr;
    }

    if (!obj || !obj.homeTeam || !obj.awayTeam) throw new Error("缺少 homeTeam 或 awayTeam 欄位");
    return obj;
  }

  global.MatchPrompts = {
    build16RuleGeminiPrompt: build16RuleGeminiPrompt,
    buildOffFieldScreenerPrompt: buildOffFieldScreenerPrompt,
    buildGeminiReviewPrompt: buildGeminiReviewPrompt,
    buildTextBriefReport: buildTextBriefReport,
    buildQuickMatchObject: buildQuickMatchObject,
    getHistory: getHistory,
    saveMatchHistory: saveMatchHistory,
    deleteMatchHistory: deleteMatchHistory,
    parseFlexibleJson: parseFlexibleJson
  };
})(window);
