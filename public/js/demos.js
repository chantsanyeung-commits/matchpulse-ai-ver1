/* ==========================================================================
   MatchPulse AI v4.1 — Demo Match Analyses & Multi-Day European Schedule
   Used automatically in Local/Offline Demo Mode before cloud keys are set
   ========================================================================== */
(function (global) {
  "use strict";

  function todayHktOffset(deltaDays) {
    var nowHkt = new Date(Date.now() + 8 * 3600 * 1000);
    nowHkt.setUTCDate(nowHkt.getUTCDate() + (deltaDays || 0));
    return nowHkt.toISOString().slice(0, 10);
  }

  var TODAY = todayHktOffset(0);
  var YESTERDAY = todayHktOffset(-1);
  var TOMORROW = todayHktOffset(1);
  var DAY2 = todayHktOffset(2);

  var LECCE_SASSUOLO = {
    league: "2026–27 意大利甲組聯賽 (第 15 輪 · 護級 6 分大戰)",
    homeTeam: "萊切",
    awayTeam: "薩斯索羅",
    homeEnglishName: "US Lecce",
    awayEnglishName: "US Sassuolo",
    matchDate: TODAY,
    leagueProfile: {
      tags: [
        "雙4-3-3護級對攻：萊切主場83%開大2.5 vs 薩斯索羅作客場場失≥2球",
        "防線雙重缺損：萊切停中堅加斯柏 vs 薩斯索羅正選龍杜拉迪腦震盪缺陣",
        "平手盤大小莊分歧（尖莊微挺客 vs 小莊略撐主）→ 焦點直指全場大2.5球"
      ],
      description: "意甲第 15 輪護級關鍵 6 分戰。萊切上輪爆冷客勝拿玻里止血，惟主場 4 連敗且 6 戰零清白（83.3%開大2.5）；薩斯索羅意甲 10 場不勝兼作客 0 勝，正選龍杜拉迪腦震盪改派梅歷把關。雙方正式正選均排 4-3-3 對攻，全場大 2.5 球共振度最高。",
      avgHomeXg: 1.50,
      avgAwayXg: 1.30,
      rho: -0.04
    },
    home: {
      rank: "意甲第 15 位 (13分・14戰4勝1和9負，入14失27)",
      xgFor: 1.15, xgAgainst: 1.62,
      npxgLast10: { matches: 10, npxgFor: 1.15, npxgAgainst: 1.62, npGoalsFor: 10, npGoalsAgainst: 19, penaltiesFor: 1, penaltiesAgainst: 2, excludePenalties: true, source: "FBref / FootyStats 近10場非十二碼" },
      formSummary: "上輪爆冷作客 1-0 擊敗拿玻里終結 6 場不勝，休足 7 日；惟主場 4 連敗且 6 場主場零清白，中堅加斯柏停賽。",
      venueSplit: { matches: 6, record: "6戰 1勝0和5負 (PPG 0.50)", goals: "入 6 失 14", npxgFor: 1.48, npxgAgainst: 1.48, xgFor: 1.63, xgAgainst: 1.48, over25Pct: 83, bttsPct: 67, cleanSheetPct: 0, venueRating: "主場大波溫床 (83%大2.5・0零封)" },
      firstHalf: { matches: 14, record: "14戰有 9 場半場落後", goals: "主場 20 球有 16 球於上半場出現", gf: 0.72, ga: 1.12, over05Pct: 86, over15Pct: 57, cleanSheetPct: 14, styleTag: "主場上半場狂爆入球" },
      finishing: { matches: 14, goalsFor: 14, goalsAgainst: 27, totalXgFor: 17.7, totalXgAgainst: 26.7, finishingTag: "終結欠運 (-3.7球)", note: "主場創造 1.63 xG 卻僅入 1.00 球，有明顯入球回歸空間。" },
      leagueRecent5: [
        { date: "2026-12-05", comp: "意甲", opponent: "拿玻里 (客)", score: "1-0", result: "W" },
        { date: "2026-11-30", comp: "意甲", opponent: "阿特蘭大 (主)", score: "1-2", result: "L" },
        { date: "2026-11-21", comp: "意甲", opponent: "拉素 (客)", score: "0-3", result: "L" },
        { date: "2026-11-07", comp: "意甲", opponent: "拖連奴 (客)", score: "1-1", result: "D" },
        { date: "2026-11-01", comp: "意甲", opponent: "熱拿亞 (主)", score: "1-2", result: "L" }
      ],
      otherRecent5: [{ date: "2026-08-15", comp: "意大利盃", opponent: "巴勒莫 (客)", score: "0-2", result: "L" }],
      schedule: { lastMatchDate: "2026-12-05", restDays: 7, matchesLast14d: 2, nextFixture: "意甲第 16 輪", rotationRisk: "低", fatigueAdj: 0.02 },
      motivation: "領先降班區 4 分，主場擊敗直接護級對手即可拉開至 7 分安全距離。"
    },
    away: {
      rank: "意甲第 18 位／降班區 (9分・14戰2勝3和9負，入17失33)",
      xgFor: 1.12, xgAgainst: 1.70,
      npxgLast10: { matches: 10, npxgFor: 1.12, npxgAgainst: 1.70, npGoalsFor: 11, npGoalsAgainst: 21, penaltiesFor: 1, penaltiesAgainst: 3, excludePenalties: true, source: "FBref / FootyStats 近10場非十二碼" },
      formSummary: "意甲連續 10 場不勝，作客 0 勝且場場失 ≥2 球；但前場貝拉迪＋艾斯普薛圖＋羅連特三叉戟仍具反擊破蛋力。",
      venueSplit: { matches: 7, record: "7戰 0勝1和6負 (PPG 0.14)", goals: "入 5 失 15", npxgFor: 1.12, npxgAgainst: 1.76, xgFor: 1.18, xgAgainst: 1.84, over25Pct: 71, bttsPct: 71, cleanSheetPct: 0, venueRating: "作客漏水王 (場場失≥2球)" },
      firstHalf: { matches: 14, record: "作客早段常失守被迫追波", goals: "全季大波及 BTTS 高達 71%", gf: 0.57, ga: 1.05, over05Pct: 79, over15Pct: 50, cleanSheetPct: 21, styleTag: "客戰防線脆弱" },
      finishing: { matches: 14, goalsFor: 17, goalsAgainst: 33, totalXgFor: 16.8, totalXgAgainst: 28.4, finishingTag: "防線超額失球 (-4.6球)", note: "全季 xGA 28.4 卻實失 33 球，門將與中路失誤頻生。" },
      leagueRecent5: [
        { date: "2026-12-07", comp: "意甲", opponent: "威尼斯 (客)", score: "1-2", result: "L" },
        { date: "2026-11-29", comp: "意甲", opponent: "拿玻里 (主)", score: "0-0", result: "D" },
        { date: "2026-11-22", comp: "意甲", opponent: "熱拿亞 (主)", score: "0-2", result: "L" },
        { date: "2026-11-07", comp: "意甲", opponent: "羅馬 (客)", score: "0-3", result: "L" },
        { date: "2026-11-02", comp: "意甲", opponent: "費倫天拿 (主)", score: "2-4", result: "L" }
      ],
      otherRecent5: [{ date: "2026-12-03", comp: "意大利盃16強", opponent: "祖雲達斯 (客)", score: "1-2", result: "L" }],
      schedule: { lastMatchDate: "2026-12-07", restDays: 5, matchesLast14d: 3, nextFixture: "意甲第 16 輪", rotationRisk: "低", fatigueAdj: -0.03 },
      motivation: "深陷降班區兼 10 場不勝，作客必須搶分無法死守。"
    },
    homeAdvantageAnalysis: { homeAdvStrength: "偏弱（但主場 xG 達 1.63）", awayDropoffLevel: "高", awayOvercomeChance: "中低", homeAtkAdj: 0.01, awayAtkAdj: -0.01, summary: "雙方主客場零封率皆 0%，對攻大波特徵遠強於勝負分野。" },
    firstHalfAnalysis: { tempoAdj: 0.08, summary: "萊切主場 20 球有 16 球於上半場出現，撞正薩斯索羅弱副選龍梅歷，上半場極易早開紀錄。" },
    handicapTierAnalysis: {
      favoriteSide: "home", underdogSide: "away", normalLineupFilterVerified: true,
      favoriteVsUnderdogTier: { tierLabel: "意甲中下游同級護級對手（正常正選）", record: "5戰 2勝0和3負", coverPct: 45, busBreakingAbility: "medium", tacticalApproach: "4-3-3 主攻但防反擊漏洞大", rating: "80% 開出 3 球以上大波", samples: [{ date: "2026-11-01", opponent: "熱拿亞 (主)", score: "1-2", covered: false, normalLineup: true, tacticalStance: "主攻反被快攻致勝" }, { date: "2026-09-13", opponent: "蒙沙 (主)", score: "3-2", covered: true, normalLineup: true, tacticalStance: "主場對攻轟入 3 球" }], note: "對正選同級隊場場對攻。" },
      underdogVsFavoriteTier: { tierLabel: "意甲中下游同級護級對手（正常正選）", record: "5戰 0勝0和5負", holdPct: 40, tacticalStance: "open_fight", resistanceLevel: "low", rating: "硬拚對攻・場場失≥2球", samples: [{ date: "2026-12-07", opponent: "威尼斯 (客)", score: "1-2", held: false, normalLineup: true, tacticalStance: "作客對攻先失守" }, { date: "2026-10-16", opponent: "費辛隆尼 (客)", score: "2-4", held: false, normalLineup: true, tacticalStance: "互爆 6 球大戰" }], note: "對正選同級隊全數輸波且失≥2球，但多數能破蛋。" },
      tacticalClashSummary: "合計 10 場同級正選交鋒有 8 場開出 3 球以上大波，對攻結構優勢極強。",
      lean: "勝負均勢易爆大波（高度指向全場大 2.5 球）",
      summary: "大 2.5 球遠比平手讓球盤穩健。"
    },
    finishingAnalysis: { summary: "萊切主場欠運具回歸空間，薩斯索羅防線超額失球且換上副選龍梅歷，大 2.5 球具真實運動戰支撐。" },
    lineMovement: {
      opening: { homeWin: 2.65, draw: 3.35, awayWin: 2.65, ahLine: 0, ahHome: 1.92, ahAway: 1.92, ouLine: 2.5 },
      closing: { homeWin: 2.72, draw: 3.49, awayWin: 2.66, ahLine: 0, ahHome: 1.97, ahAway: 1.92, ouLine: 2.5 },
      bookmakers: [
        { name: "Pinnacle (尖莊)", bookType: "big", returnRate: 97.1, open1x2: "2.65/3.35/2.65", close1x2: "2.72/3.49/2.66", openAh: "0 (1.92/1.92)", closeAh: "0 (1.97/1.92)", openOu: "2.5 (1.92/1.95)", closeOu: "2.5 (1.85/2.04)", lean: "大2.5急壓至1.85" },
        { name: "Unibet (中小歐莊)", bookType: "small", returnRate: 93.8, open1x2: "2.60/3.35/2.60", close1x2: "2.60/3.35/2.60", openAh: "0 (1.90/1.90)", closeAh: "0 (1.90/1.90)", openOu: "2.5", closeOu: "2.5 (1.82/1.98)", lean: "平手均勢・睇大波" },
        { name: "William Hill (歐莊)", bookType: "small", returnRate: 91.9, open1x2: "2.62/3.30/2.60", close1x2: "2.50/3.30/2.60", openAh: "0 (1.87/1.93)", closeAh: "0 (1.85/1.95)", openOu: "2.5", closeOu: "2.5 (1.80/1.95)", lean: "小莊略撐主・同步睇大2.5" }
      ],
      oddsAnalysis: {
        strengthTeam: "even", hotTeam: "home", initialHeatSide: "home", linePattern: "static",
        heatOutcome: "mid_water_danger", euroAsiaCompare: "aligned",
        devilsAdvocate: "換位思考：大 2.5 球馬會壓到 1.77 偏熱，會唔會護級大戰雙方驚輸而踢成 0-0 悶戰？",
        counterRefuted: true,
        counterConclusion: "可合理駁倒：兩隊正選同排 4-3-3 進攻陣，萊切主場 0 零封、薩斯索羅作客場場失 ≥2 球兼換上弱副選門將梅歷，客觀上不具備死守零失球能力。"
      },
      stance: "平手盤大小莊嚴重分歧；大小球則全球一致強壓大 2.5 球（尖莊 1.85、馬會 1.77）",
      confidence: "高（大2.5球共振）",
      trapAlert: "平手盤屬中水僵局且大小莊分歧，建議避開勝負盤集中大 2.5 球。",
      summary: "全場大 2.5 球獲外圍尖莊、中小莊及馬會一致壓水背書。"
    },
    tacticalOpennessAdj: 0.0,
    h2h: {
      summary: "近 4 次意甲交手萊切 2 勝 2 和不敗，最近一次（2026年5月）對爆 3-2 萊切勝。",
      matches: [
        { date: "2026-05-17", comp: "意甲", home: "薩斯索羅", away: "萊切", score: "2-3" },
        { date: "2025-10-18", comp: "意甲", home: "萊切", away: "薩斯索羅", score: "0-0" },
        { date: "2024-09-24", comp: "意大利盃", home: "萊切", away: "薩斯索羅", score: "0-2" },
        { date: "2024-04-21", comp: "意甲", home: "薩斯索羅", away: "萊切", score: "0-3" },
        { date: "2023-10-06", comp: "意甲", home: "萊切", away: "薩斯索羅", score: "1-1" }
      ]
    },
    news: [
      "【正式正選核實】兩隊均排 4-3-3；薩斯索羅前場出齊貝拉迪＋艾斯普薛圖＋羅連特最強三叉戟。",
      "【關鍵門將變動】薩斯索羅正選門將杜拉迪腦震盪休戰，由季初失誤偏多嘅梅歷頂上把關。",
      "【防線傷停】萊切主力中堅加斯柏停賽（施拔頂上）；執法球證馬利亞尼、氣溫 11°C。"
    ],
    absentPlayers: [
      { side: "home", name: "基亞朗達·加斯柏 (主力中堅)", status: "停賽缺陣", roleType: "out", replacementName: "查美爾·施拔", replacementGrade: "moderate", replacementStats: "意甲防空與防線指揮力略遜加斯柏", reason: "停賽削弱中路防空 (0.80x)", atkDelta: 0.0, defDelta: 0.06, active: true },
      { side: "away", name: "史提芬奴·杜拉迪 (正選門將)", status: "腦震盪缺陣", roleType: "gk", replacementName: "阿里贊尼特·梅歷", replacementGrade: "moderate", replacementStats: "季初因多次失誤被貶後備，撲救穩定性遜於杜拉迪", reason: "弱副選龍頂上推高失球風險", atkDelta: 0.0, defDelta: 0.08, active: true },
      { side: "away", name: "丹尼爾·保洛卡 / 干尼 (中場)", status: "傷缺", roleType: "out", replacementName: "尼曼查·馬迪 / 蘇利文拿", replacementGrade: "moderate", replacementStats: "老將馬迪 10 日 3 戰覆蓋範圍有限", reason: "中場屏障下降 (0.80x)", atkDelta: -0.02, defDelta: 0.05, active: true },
      { side: "away", name: "基朗·寶維 (前鋒)", status: "停賽", roleType: "out", replacementName: "施巴斯坦奴·艾斯普薛圖", replacementGrade: "equal", replacementStats: "與貝拉迪＋羅連特屬無縫平替", reason: "前線平替 (0.25x)", atkDelta: -0.03, defDelta: 0.0, active: true }
    ],
    contextFactors: { homeGk: "normal", awayGk: "backup_weak", homeLookahead: false, awayLookahead: false, homeHeavyLegs: false, awayHeavyLegs: false, weather: "normal", relocatedHome: false, homeZeroDm: false, awayZeroDm: false, highCardRisk: false },
    hkjcOdds: { ahLine: 0, ahHome: 1.95, ahAway: 1.85, ouLine: 2.5, ouOver: 1.77, ouUnder: 1.93 },
    externalOdds: { source: "Pinnacle / William Hill / Unibet", homeWin: 2.72, draw: 3.49, awayWin: 2.66, ahLine: 0, ahHome: 1.97, ahAway: 1.92, ouLine: 2.5, ouOver: 1.85, ouUnder: 2.04, htAhLine: 0, htAhHome: null, htAhAway: null, htOuLine: 1.0, htOuOver: null, htOuUnder: null },
    factCheckNotes: [
      { item: "2026–27 意甲第15輪積分與正選核實", status: "verified", detail: "萊切第15位(13分) vs 薩斯索羅第18位(9分)，雙 4-3-3 正選與馬會實盤已綁定。" }
    ]
  };

  var MONTERREY = {
    league: "2026–27 墨甲秋季季後賽 (8強首回合 · 歐亞折算示範)",
    homeTeam: "蒙特雷", awayTeam: "CF阿美利加", homeEnglishName: "CF Monterrey", awayEnglishName: "Club América", matchDate: "2026-11-26",
    leagueProfile: { tags: ["同級正選：蒙特雷破密集偏弱 vs 阿美利加反抗強", "往績遞減：近2場和波佔比 76%", "剔除阿美利加3球十二碼灌水"], description: "v3.8 經典示範：調高同級正選權重至 35%＋歐亞橫向降賠付，精準鎖定 CF阿美利加 +0.25（實果 0-0）。", avgHomeXg: 1.48, avgAwayXg: 1.32, rho: -0.05 },
    home: {
      rank: "秋季第 6 位 (27分・17戰8勝3和6負，入29失25)", xgFor: 1.44, xgAgainst: 1.19,
      npxgLast10: { matches: 10, npxgFor: 1.44, npxgAgainst: 1.19, npGoalsFor: 15, npGoalsAgainst: 11, penaltiesFor: 2, penaltiesAgainst: 1, excludePenalties: true, source: "FBref / FotMob 近10場非十二碼" },
      formSummary: "季尾兩連勝零封，副選卡德納斯上仗 5 撲零封屬強平替。",
      venueSplit: { matches: 8, record: "8戰 4勝2和2負", goals: "入 16 失 11", npxgFor: 1.54, npxgAgainst: 1.16, xgFor: 1.54, xgAgainst: 1.16, over25Pct: 63, bttsPct: 63, cleanSheetPct: 25, venueRating: "主場強韌" },
      firstHalf: { matches: 17, record: "主場半場第 2 位", goals: "入 12 失 7", gf: 1.06, ga: 0.71, over05Pct: 76, over15Pct: 47, cleanSheetPct: 47, styleTag: "主場開局搶攻" },
      finishing: { matches: 17, goalsFor: 29, goalsAgainst: 25, totalXgFor: 25.8, totalXgAgainst: 22.4, finishingTag: "高效終結 (+3.2球)", note: "副選門將卡德納斯上輪 5 撲零封，絕非漏斗龍門。" },
      leagueRecent5: [{ date: "2026-11-21", comp: "墨甲", opponent: "普馬斯 (客)", score: "2-0", result: "W" }, { date: "2026-11-14", comp: "墨甲", opponent: "克雷塔羅 (客)", score: "1-0", result: "W" }],
      otherRecent5: [{ date: "2026-09-02", comp: "北美聯賽盃", opponent: "CF阿美利加 (中)", score: "2-2", result: "D" }],
      schedule: { lastMatchDate: "2026-11-21", restDays: 4, matchesLast14d: 2, nextFixture: "次回合 @ 阿美利加", rotationRisk: "中", fatigueAdj: 0 },
      motivation: "首回合主場求勝。"
    },
    away: {
      rank: "秋季第 3 位 (30分・17戰8勝6和3負，入38失24)", xgFor: 1.68, xgAgainst: 1.34,
      npxgLast10: { matches: 10, npxgFor: 1.68, npxgAgainst: 1.34, npGoalsFor: 19, npGoalsAgainst: 13, penaltiesFor: 3, penaltiesAgainst: 1, excludePenalties: true, source: "FBref / FotMob 近10場非十二碼" },
      formSummary: "手握第 3 名和局晉級優勢；近 10 場獲判 3 個十二碼，剔除點球後 npxGF 回落至 1.68。",
      venueSplit: { matches: 9, record: "9戰 5勝2和2負", goals: "入 23 失 16", npxgFor: 1.72, npxgAgainst: 1.42, xgFor: 1.72, xgAgainst: 1.42, over25Pct: 67, bttsPct: 78, cleanSheetPct: 11, venueRating: "作客抗壓極強" },
      firstHalf: { matches: 17, record: "作客半場第 5 位", goals: "入 14 失 13", gf: 0.82, ga: 0.76, over05Pct: 76, over15Pct: 41, cleanSheetPct: 47, styleTag: "下半場全墨甲第1" },
      finishing: { matches: 17, goalsFor: 38, goalsAgainst: 24, totalXgFor: 31.7, totalXgAgainst: 24.0, finishingTag: "近10場獲3點球", note: "已剔除點球還原真實運動戰威脅。" },
      leagueRecent5: [{ date: "2026-11-21", comp: "墨甲", opponent: "堤格雷斯 (客)", score: "0-1", result: "L" }, { date: "2026-11-07", comp: "墨甲", opponent: "普馬斯 (客)", score: "2-2", result: "D" }],
      otherRecent5: [],
      schedule: { lastMatchDate: "2026-11-21", restDays: 4, matchesLast14d: 2, nextFixture: "次回合 vs 蒙特雷", rotationRisk: "中", fatigueAdj: 0 },
      motivation: "作客先求不敗返主場收割。"
    },
    homeAdvantageAnalysis: { homeAdvStrength: "中偏強", awayDropoffLevel: "極低", awayOvercomeChance: "中高", homeAtkAdj: 0.05, awayAtkAdj: -0.10, summary: "兩隊門將皆屬平替，切忌盲追大波。" },
    firstHalfAnalysis: { tempoAdj: -0.02, summary: "季後賽首回合防守嚴密。" },
    handicapTierAnalysis: {
      favoriteSide: "home", underdogSide: "away", normalLineupFilterVerified: true,
      favoriteVsUnderdogTier: { tierLabel: "墨甲前九名正選", record: "8戰 3勝2和3負", coverPct: 38, busBreakingAbility: "weak", tacticalApproach: "遇低位乏爆破點", rating: "穿盤率僅 38%", samples: [], note: "破密集乏力。" },
      underdogVsFavoriteTier: { tierLabel: "墨甲前九名正選", record: "8戰 2勝4和2負", holdPct: 75, tacticalStance: "counter_threat", resistanceLevel: "high", rating: "75% 守住 +0.25", samples: [], note: "具極強反抗反擊力。" },
      tacticalClashSummary: "蒙特雷破密集偏弱(38%)撞正阿美利加反擊守盤(75%)。",
      lean: "受讓方守盤佔優 (CF阿美利加 +0.25)", summary: "高度集中 CF阿美利加 +0.25。"
    },
    finishingAnalysis: { summary: "剔除點球後大 2.5 球無正 EV。" },
    lineMovement: {
      opening: { homeWin: 2.25, draw: 3.35, awayWin: 2.75, ahLine: -0.25, ahHome: 1.93, ahAway: 1.88, ouLine: 2.5 },
      closing: { homeWin: 2.33, draw: 3.32, awayWin: 3.16, ahLine: -0.25, ahHome: 2.01, ahAway: 1.86, ouLine: 2.5 },
      bookmakers: [
        { name: "Pinnacle (尖莊)", bookType: "big", returnRate: 95.8, open1x2: "2.25/3.35/2.75", close1x2: "2.33/3.32/3.16", openAh: "-0.25 (1.93/1.88)", closeAh: "-0.25 (2.01/1.86)", openOu: "2.5", closeOu: "2.5 (1.92/1.93)", lean: "壓低阿美利加 +0.25" },
        { name: "中小歐莊均值", bookType: "small", returnRate: 91.5, open1x2: "2.28/3.30/2.80", close1x2: "2.35/3.25/3.10", openAh: "-0.25 (1.95/1.85)", closeAh: "-0.25 (2.03/1.84)", openOu: "2.5", closeOu: "2.5 (1.90/1.92)", lean: "小莊企高主水挺下盤" }
      ],
      oddsAnalysis: { strengthTeam: "away", hotTeam: "home", linePattern: "static", heatOutcome: "heat_fail", euroAsiaCompare: "lower_payout_away", devilsAdvocate: "主隊連勝升主水至 2.01 會唔會係阻上？", counterRefuted: true, counterConclusion: "終賠折算平半主應逾 2.06，實盤客低一級屬降賠付，撐客 +0.25 閉環！" },
      stance: "尖莊壓低阿美利加 +0.25 (1.86)，歐亞橫向降賠付", confidence: "中高", trapAlert: "主隊平半高水誘上特徵明顯。", summary: "五大原則一致指向受讓方。"
    },
    tacticalOpennessAdj: -0.06,
    h2h: { summary: "近兩次交手全和。", matches: [{ date: "2026-10-10", comp: "墨甲", home: "CF阿美利加", away: "蒙特雷", score: "1-1" }, { date: "2026-09-02", comp: "北美聯賽盃", home: "蒙特雷", away: "CF阿美利加", score: "2-2" }] },
    news: ["兩隊副選門將均經核實屬實力派平替 (equal)。"],
    absentPlayers: [
      { side: "home", name: "安德拉達 (門將)", status: "缺陣", roleType: "gk", replacementName: "卡德納斯", replacementGrade: "equal", replacementStats: "上輪 5 撲零封", reason: "強平替 (0.25x)", atkDelta: 0, defDelta: 0.08, active: true },
      { side: "away", name: "馬拉貢 (門將)", status: "後備", roleType: "gk", replacementName: "哥達 (39歲老將)", replacementGrade: "equal", replacementStats: "冠軍級老門將", reason: "平替 (0.25x)", atkDelta: 0, defDelta: 0.08, active: true }
    ],
    contextFactors: { homeGk: "backup_proven", awayGk: "backup_proven", homeLookahead: false, awayLookahead: false, homeHeavyLegs: false, awayHeavyLegs: false, weather: "normal", relocatedHome: false, homeZeroDm: false, awayZeroDm: false, highCardRisk: false },
    externalOdds: { source: "Pinnacle", homeWin: 2.33, draw: 3.32, awayWin: 3.16, ahLine: -0.25, ahHome: 2.01, ahAway: 1.86, ouLine: 2.5, ouOver: 1.92, ouUnder: 1.93, htAhLine: 0, htOuLine: 1.0 },
    factCheckNotes: [{ item: "示範場次核實", status: "verified", detail: "歐亞折算與同級正選高權重示範。" }]
  };

  var JETS = {
    league: "2026–27 亞冠精英聯賽 (大熱必死＋留力閘門示範)",
    homeTeam: "紐卡素噴射機", awayTeam: "柏雷素爾", homeEnglishName: "Newcastle Jets", awayEnglishName: "Kashiwa Reysol", matchDate: "2026-11-24",
    leagueProfile: { tags: ["移師高士福", "客隊4日後爭冠硬撼廣島", "相似盤口升至球半中水"], description: "經典留力與大熱必死避坑示範（實果柏雷素爾 2-1 小勝收油輸深盤）。", avgHomeXg: 1.72, avgAwayXg: 1.40, rho: -0.04 },
    home: {
      rank: "亞冠第 16 位 (0分)", xgFor: 1.48, xgAgainst: 1.86,
      npxgLast10: { matches: 8, npxgFor: 1.48, npxgAgainst: 1.86, npGoalsFor: 9, npGoalsAgainst: 18, penaltiesFor: 1, penaltiesAgainst: 2, excludePenalties: true, source: "Opta / FotMob" },
      formSummary: "開季 9 戰 0 勝，缺中鋒活特與中堅格蘭特。",
      venueSplit: { matches: 2, record: "0勝1和1負", goals: "入1失4", npxgFor: 1.42, npxgAgainst: 1.82, xgFor: 1.42, xgAgainst: 1.82, over25Pct: 50, bttsPct: 50, cleanSheetPct: 0, venueRating: "移師非慣常主場" },
      firstHalf: { matches: 4, record: "1勝3負", goals: "入1失3", gf: 0.25, ga: 0.75, over05Pct: 100, over15Pct: 0, cleanSheetPct: 25, styleTag: "早段易失波" },
      finishing: { matches: 4, goalsFor: 4, goalsAgainst: 8, totalXgFor: 7.2, totalXgAgainst: 7.5, finishingTag: "吐餅王 (-3.2球)", note: "轉化率極低。" },
      leagueRecent5: [{ date: "2026-11-07", comp: "澳職", opponent: "珀斯光輝", score: "1-2", result: "L" }],
      otherRecent5: [{ date: "2026-11-03", comp: "亞冠", opponent: "上海海港", score: "2-4", result: "L" }],
      schedule: { lastMatchDate: "2026-11-07", restDays: 17, matchesLast14d: 0, nextFixture: "神戶", rotationRisk: "中", fatigueAdj: 0.04 },
      motivation: "力圖止血。"
    },
    away: {
      rank: "亞冠第 4 位 (7分)｜日職第 3 位", xgFor: 1.74, xgAgainst: 1.38,
      npxgLast10: { matches: 10, npxgFor: 1.74, npxgAgainst: 1.38, npGoalsFor: 20, npGoalsAgainst: 12, penaltiesFor: 2, penaltiesAgainst: 1, excludePenalties: true, source: "FBref / FotMob" },
      formSummary: "4 日後硬撼爭冠勁敵廣島三箭，領先易收油。",
      venueSplit: { matches: 7, record: "客5勝1和1負", goals: "入14失9", npxgFor: 1.78, npxgAgainst: 1.36, xgFor: 1.78, xgAgainst: 1.36, over25Pct: 57, bttsPct: 57, cleanSheetPct: 29, venueRating: "常小勝收油" },
      firstHalf: { matches: 15, record: "5勝5和5負", goals: "入10失10", gf: 0.67, ga: 0.67, over05Pct: 80, over15Pct: 40, cleanSheetPct: 47, styleTag: "下半場收割" },
      finishing: { matches: 15, goalsFor: 31, goalsAgainst: 21, totalXgFor: 23.7, totalXgAgainst: 19.1, finishingTag: "超高效 (+7.3球)", note: "表現出色但需留力。" },
      leagueRecent5: [{ date: "2026-11-20", comp: "日職", opponent: "市原千葉", score: "0-1", result: "L" }],
      otherRecent5: [{ date: "2026-11-03", comp: "亞冠", opponent: "大田市民", score: "2-0", result: "W" }],
      schedule: { lastMatchDate: "2026-11-20", restDays: 4, matchesLast14d: 3, nextFixture: "2026-11-28 vs 廣島三箭 (爭冠大戰)", rotationRisk: "高", fatigueAdj: -0.05 },
      motivation: "兼顧 4 日後爭冠大戰。"
    },
    homeAdvantageAnalysis: { homeAdvStrength: "偏弱", awayDropoffLevel: "極低", awayOvercomeChance: "高", homeAtkAdj: -0.05, awayAtkAdj: 0.05, summary: "移師高士福削弱主隊優勢。" },
    firstHalfAnalysis: { tempoAdj: 0.05, summary: "噴射機早段脆弱。" },
    handicapTierAnalysis: {
      favoriteSide: "away", underdogSide: "home", normalLineupFilterVerified: true,
      favoriteVsUnderdogTier: { tierLabel: "中下游弱隊", record: "7戰5勝1和1負", coverPct: 57, busBreakingAbility: "medium", tacticalApproach: "領先即控球降速", rating: "常小勝收油", samples: [], note: "深盤高危。" },
      underdogVsFavoriteTier: { tierLabel: "亞冠前列強敵", record: "4戰全敗", holdPct: 0, tacticalStance: "open_fight", resistanceLevel: "low", rating: "對攻易崩", samples: [], note: "易失波。" },
      tacticalClashSummary: "柏雷素爾留力廣島三箭令深盤 -1.5 觸發雙重避坑閘門。",
      lean: "讓球方佔優 (惟觸發留力深盤閘門)", summary: "留力風險高。"
    },
    finishingAnalysis: { summary: "3.75 球線口偏高。" },
    lineMovement: {
      opening: { homeWin: 5.37, draw: 4.88, awayWin: 1.48, ahLine: 1.25, ahHome: 1.88, ahAway: 1.94, ouLine: 3.5 },
      closing: { homeWin: 6.27, draw: 5.80, awayWin: 1.38, ahLine: 1.5, ahHome: 1.90, ahAway: 1.92, ouLine: 3.75 },
      bookmakers: [{ name: "Pinnacle", bookType: "big", returnRate: 94.6, open1x2: "5.37/4.88/1.48", close1x2: "6.27/5.80/1.38", openAh: "+1.25 (1.88/1.94)", closeAh: "+1.5 (1.90/1.92)", openOu: "3.5", closeOu: "3.75", lean: "相似盤口升至球半中水" }],
      oddsAnalysis: { strengthTeam: "away", hotTeam: "away", linePattern: "similar_dog", heatOutcome: "heat_success", euroAsiaCompare: "overheat_away", devilsAdvocate: "噴射機失 19 球會唔會單純實力碾壓？", counterRefuted: true, counterConclusion: "實力與大熱重合升盤至球半中水＋4日後爭冠硬撼廣島，實戰 2-1 小勝輸盤！" },
      stance: "相似盤口造熱成功深盤陷阱", confidence: "高", trapAlert: "大熱必死＋爭冠留力雙重警報！", summary: "切忌追上盤深盤。"
    },
    tacticalOpennessAdj: 0.05,
    h2h: { summary: "首次交鋒。", matches: [] },
    news: ["柏雷素爾 4 日後大戰爭冠勁敵廣島三箭。"],
    absentPlayers: [
      { side: "home", name: "活特 (射手)", status: "停賽", roleType: "out", replacementName: "無鋒陣", replacementGrade: "cliff", replacementStats: "無正統 9 號支點", reason: "斷崖降級 (1.35x)", atkDelta: -0.12, defDelta: 0, active: true },
      { side: "home", name: "格蘭特 (中堅)", status: "缺陣", roleType: "out", replacementName: "青年防線", replacementGrade: "cliff", replacementStats: "防空斷層", reason: "斷崖降級 (1.35x)", atkDelta: 0, defDelta: 0.07, active: true }
    ],
    contextFactors: { homeGk: "normal", awayGk: "normal", homeLookahead: false, awayLookahead: true, homeHeavyLegs: false, awayHeavyLegs: false, weather: "heavy_rain", relocatedHome: true, homeZeroDm: false, awayZeroDm: false, highCardRisk: false },
    externalOdds: { source: "Pinnacle", homeWin: 6.27, draw: 5.80, awayWin: 1.38, ahLine: 1.5, ahHome: 1.90, ahAway: 1.92, ouLine: 3.75, ouOver: 1.92, ouUnder: 1.90, htAhLine: 0.5, htAhHome: 2.08, htAhAway: 1.72, htOuLine: 1.5, htOuOver: 1.85, htOuUnder: 1.87 },
    factCheckNotes: [{ item: "留力避坑示範", status: "verified", detail: "展示大熱升盤中水＋留力閘門。" }]
  };

  // Realistic multi-day European Top 5 + UCL/UEL schedule for Offline / Local Demo Mode
  var DEMO_SCHEDULE = [
    {
      id: "demo_sa_lecce_sassuolo",
      match_date: TODAY,
      kickoff_utc: TODAY + "T17:00:00Z",
      league_code: "SA",
      league_name: "意大利甲組聯賽",
      matchday: "第 15 輪",
      home_team: "萊切", away_team: "薩斯索羅",
      home_en: "US Lecce", away_en: "US Sassuolo",
      status: "SCHEDULED", home_score: null, away_score: null,
      analyzed: true,
      demoAnalysisKey: "lecce_sassuolo",
      analysisSummary: { predictedScore: "1-1", confidenceScore: 78, verdictHeadline: "✅ 首選：全場大 2.5 球 (馬會 1.77)", modelUsed: "gemini-2.5-flash", hasHkjcOdds: true }
    },
    {
      id: "demo_pl_arsenal_everton",
      match_date: TODAY,
      kickoff_utc: TODAY + "T15:00:00Z",
      league_code: "PL",
      league_name: "英格蘭超級聯賽",
      matchday: "第 16 輪",
      home_team: "阿仙奴", away_team: "愛華頓",
      home_en: "Arsenal", away_en: "Everton",
      status: "SCHEDULED", home_score: null, away_score: null,
      analyzed: false,
      analysisSummary: null
    },
    {
      id: "demo_pl_liverpool_fulham",
      match_date: TODAY,
      kickoff_utc: TODAY + "T15:00:00Z",
      league_code: "PL",
      league_name: "英格蘭超級聯賽",
      matchday: "第 16 輪",
      home_team: "利物浦", away_team: "富咸",
      home_en: "Liverpool", away_en: "Fulham",
      status: "SCHEDULED", home_score: null, away_score: null,
      analyzed: false,
      analysisSummary: null
    },
    {
      id: "demo_pd_madrid_rayo",
      match_date: TODAY,
      kickoff_utc: TODAY + "T20:00:00Z",
      league_code: "PD",
      league_name: "西班牙甲組聯賽",
      matchday: "第 17 輪",
      home_team: "華歷簡奴", away_team: "皇家馬德里",
      home_en: "Rayo Vallecano", away_en: "Real Madrid",
      status: "SCHEDULED", home_score: null, away_score: null,
      analyzed: false,
      analysisSummary: null
    },
    {
      id: "demo_bl1_bayern_mainz",
      match_date: TODAY,
      kickoff_utc: TODAY + "T14:30:00Z",
      league_code: "BL1",
      league_name: "德國甲組聯賽",
      matchday: "第 14 輪",
      home_team: "緬恩斯", away_team: "拜仁慕尼黑",
      home_en: "Mainz 05", away_en: "Bayern Munich",
      status: "SCHEDULED", home_score: null, away_score: null,
      analyzed: false,
      analysisSummary: null
    },
    {
      id: "demo_fl1_psg_lyon",
      match_date: TOMORROW,
      kickoff_utc: TOMORROW + "T19:45:00Z",
      league_code: "FL1",
      league_name: "法國甲組聯賽",
      matchday: "第 15 輪",
      home_team: "巴黎聖日耳門", away_team: "里昂",
      home_en: "Paris Saint-Germain", away_en: "Olympique Lyonnais",
      status: "SCHEDULED", home_score: null, away_score: null,
      analyzed: false,
      analysisSummary: null
    },
    {
      id: "demo_cl_inter_barca",
      match_date: DAY2,
      kickoff_utc: DAY2 + "T20:00:00Z",
      league_code: "CL",
      league_name: "歐洲聯賽冠軍盃",
      matchday: "聯賽階段",
      home_team: "國際米蘭", away_team: "巴塞隆拿",
      home_en: "Inter Milan", away_en: "FC Barcelona",
      status: "SCHEDULED", home_score: null, away_score: null,
      analyzed: false,
      analysisSummary: null
    },
    {
      id: "demo_el_roma_porto",
      match_date: DAY2,
      kickoff_utc: DAY2 + "T17:45:00Z",
      league_code: "EL",
      league_name: "歐霸盃",
      matchday: "聯賽階段",
      home_team: "羅馬", away_team: "波圖",
      home_en: "AS Roma", away_en: "FC Porto",
      status: "SCHEDULED", home_score: null, away_score: null,
      analyzed: false,
      analysisSummary: null
    },
    {
      id: "demo_prev_monterrey",
      match_date: YESTERDAY,
      kickoff_utc: YESTERDAY + "T19:00:00Z",
      league_code: "SA",
      league_name: "實戰經典示範（歐亞折算）",
      matchday: "示範復盤",
      home_team: "蒙特雷", away_team: "CF阿美利加",
      home_en: "CF Monterrey", away_en: "Club América",
      status: "FINISHED", home_score: 0, away_score: 0,
      analyzed: true,
      demoAnalysisKey: "monterrey",
      analysisSummary: { predictedScore: "1-1", confidenceScore: 96, verdictHeadline: "✅ 首選：CF阿美利加 (+0.25) · 實果 0-0 收米", modelUsed: "demo-v3.8", hasHkjcOdds: false }
    }
  ];

  global.DEMO_MATCHES = {
    lecce_sassuolo: LECCE_SASSUOLO,
    monterrey: MONTERREY,
    jets: JETS
  };

  global.DEMO_DAILY_SCHEDULE = DEMO_SCHEDULE;
})(window);
